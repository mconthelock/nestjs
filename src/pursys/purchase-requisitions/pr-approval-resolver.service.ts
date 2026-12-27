import { Injectable } from '@nestjs/common';
import { BudgetApproverType } from 'src/common/Entities/pursys/table/BUDGET_APPROVAL_RULES.entity';
import {
    PurchaserApprovalMode,
    PurchaserApproverType,
} from 'src/common/Entities/pursys/table/PURCHASER_COST_CENTER_MAP.entity';
import { PrApprovalGroup } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { UsersService } from 'src/amec/users/users.service';
import { BudgetApprovalRulesService } from 'src/pursys/budget/approval-rules/budget-approval-rules.service';
import { OrgTreeService } from 'src/webform/org-tree/org-tree.service';
import { OrgposService } from 'src/webform/orgpos/orgpos.service';
import { RepService } from 'src/webform/rep/rep.service';
import { PurchaserMapService } from './purchaser-map/purchaser-map.service';
import {
    PurchaseRequisitionsRepository,
    WebformKey,
} from './purchase-requisitions.repository';

export interface ResolvedApprover {
    empno: string;
    repEmpno: string;
    roleLabel: string | null;
}

export interface ResolvedApprovalStep {
    group: PrApprovalGroup;
    stepOrder: number;
    capvType: '1' | '2' | '3';
    approvers: ResolvedApprover[];
}

export interface ResolvedThreeGroupFlow {
    requestorGroupNote: string;
    budgetSteps: ResolvedApprovalStep[];
    purchaserSteps: ResolvedApprovalStep[];
}

@Injectable()
export class PrApprovalResolverService {
    constructor(
        private readonly prRepo: PurchaseRequisitionsRepository,
        private readonly budgetRulesService: BudgetApprovalRulesService,
        private readonly purchaserMapService: PurchaserMapService,
        private readonly orgposService: OrgposService,
        private readonly orgTreeService: OrgTreeService,
        private readonly usersService: UsersService,
        private readonly repService: RepService,
    ) {}

    private async resolveRep(empno: string): Promise<string> {
        try {
            const rep = await this.repService.getRepresent({ VEMPNO: empno });
            return rep || empno;
        } catch {
            return empno;
        }
    }

    private async resolveOrgPosApprovers(
        orgId: string,
        posNo: string,
    ): Promise<string[]> {
        try {
            const rows: any[] =
                (await this.orgposService.getOrgPos({
                    VORGNO: orgId,
                    VPOSNO: posNo,
                })) ?? [];
            const empnos = rows
                .map((r) => String(r.VEMPNO ?? r.SEMPNO ?? '').trim())
                .filter(Boolean);
            return Array.from(new Set(empnos));
        } catch {
            return [];
        }
    }

    private async resolveOrgTreeManagerForEmp(
        empno: string,
        targetPosNo: string,
    ): Promise<string[]> {
        try {
            const user: any = await this.usersService.findEmp(empno);
            if (!user) return [];
            const orgno =
                user.SSECCODE && user.SSECCODE !== '00'
                    ? user.SSECCODE
                    : user.SDEPCODE && user.SDEPCODE !== '00'
                      ? user.SDEPCODE
                      : user.SDIVCODE;
            if (!orgno) return [];
            const rows: any[] =
                (await this.orgTreeService.getOrgTree(
                    orgno,
                    targetPosNo,
                    empno,
                    user.SPOSCODE || '',
                )) ?? [];
            const empnos = rows
                .map((r) => String(r.VEMPNO ?? r.SEMPNO ?? '').trim())
                .filter(Boolean);
            return Array.from(new Set(empnos));
        } catch {
            return [];
        }
    }

    /**
     * Resolves Group 2 (Budget Approvers by category + amount threshold)
     * and Group 3 (Purchasers + their managers via EMPNO / ORG_TREE_MGR / ORG_POS).
     */
    async resolveDynamicGroups(params: {
        costCenterId: string;
        items: Array<{ budgetLineId: number; lineTotalThb: number }>;
    }): Promise<ResolvedThreeGroupFlow> {
        const budgetLines = await this.prRepo.findBudgetLinesByIds(
            params.items.map((i) => i.budgetLineId),
        );
        const lineMap = new Map(budgetLines.map((l) => [l.ID, l]));

        const totalPrAmountThb = params.items.reduce(
            (sum, i) => sum + Number(i.lineTotalThb || 0),
            0,
        );

        // 1. Aggregate total THB per budget category
        const categoryTotals = new Map<
            number,
            { categoryId: number; mainTypeCode: string | null; totalThb: number }
        >();
        for (const item of params.items) {
            const line = lineMap.get(item.budgetLineId);
            if (!line) continue;
            const existing = categoryTotals.get(line.CATEGORY_ID);
            if (existing) {
                existing.totalThb += Number(item.lineTotalThb);
            } else {
                categoryTotals.set(line.CATEGORY_ID, {
                    categoryId: line.CATEGORY_ID,
                    mainTypeCode: line.category?.MAIN_TYPE_CODE ?? null,
                    totalThb: Number(item.lineTotalThb),
                });
            }
        }

        // 2. Resolve Group 2 (BUDGET_GRP) grouped by STEP_ORDER
        const budgetByOrder = new Map<number, Map<string, ResolvedApprover>>();
        for (const cat of categoryTotals.values()) {
            const rules =
                await this.budgetRulesService.resolveRulesForCategoryAmount(
                    cat.categoryId,
                    cat.mainTypeCode,
                    cat.totalThb,
                );
            for (const rule of rules) {
                let empnos: string[] = [];
                if (
                    rule.APPROVER_TYPE === BudgetApproverType.EMPNO &&
                    rule.APPROVER_EMPNO
                ) {
                    empnos = [rule.APPROVER_EMPNO.trim()];
                } else if (
                    rule.APPROVER_TYPE === BudgetApproverType.ORG_POS &&
                    rule.APPROVER_ORG_ID &&
                    rule.APPROVER_POS_NO
                ) {
                    empnos = await this.resolveOrgPosApprovers(
                        rule.APPROVER_ORG_ID,
                        rule.APPROVER_POS_NO,
                    );
                }

                if (empnos.length === 0) continue;
                let stepMap = budgetByOrder.get(rule.STEP_ORDER);
                if (!stepMap) {
                    stepMap = new Map<string, ResolvedApprover>();
                    budgetByOrder.set(rule.STEP_ORDER, stepMap);
                }
                for (const empno of empnos) {
                    if (!stepMap.has(empno)) {
                        stepMap.set(empno, {
                            empno,
                            repEmpno: await this.resolveRep(empno),
                            roleLabel: rule.ROLE_LABEL || 'Budget Approver',
                        });
                    }
                }
            }
        }

        const budgetSteps: ResolvedApprovalStep[] = Array.from(
            budgetByOrder.entries(),
        )
            .sort(([a], [b]) => a - b)
            .map(([stepOrder, approverMap]) => {
                const approvers = Array.from(approverMap.values());
                return {
                    group: PrApprovalGroup.BUDGET_GRP,
                    stepOrder,
                    capvType: approvers.length > 1 ? '3' : '1',
                    approvers,
                };
            });

        // 3. Resolve Group 3 (PUR_GRP) from PURCHASER_COST_CENTER_MAP
        //    Supports EMPNO, ORG_TREE_MGR (auto-resolves manager of anchor purchaser), and ORG_POS
        const purchaserMappings =
            await this.purchaserMapService.resolveForCostCenter(
                params.costCenterId,
                totalPrAmountThb,
            );

        const sortedMappings = [...purchaserMappings].sort(
            (a, b) => a.STEP_ORDER - b.STEP_ORDER || Number(b.IS_PRIMARY) - Number(a.IS_PRIMARY),
        );

        const purByOrder = new Map<
            number,
            { mode: PurchaserApprovalMode; approvers: Map<string, ResolvedApprover> }
        >();
        let anchorPurchaserEmpno: string | null = null;

        for (const mapping of sortedMappings) {
            const approverType =
                mapping.APPROVER_TYPE ?? PurchaserApproverType.EMPNO;
            let empnos: string[] = [];

            if (
                approverType === PurchaserApproverType.EMPNO &&
                mapping.PURCHASER_EMPNO
            ) {
                const emp = mapping.PURCHASER_EMPNO.trim();
                empnos = [emp];
                if (!anchorPurchaserEmpno) {
                    anchorPurchaserEmpno = emp;
                }
            } else if (
                approverType === PurchaserApproverType.ORG_TREE_MGR &&
                mapping.APPROVER_POS_NO &&
                anchorPurchaserEmpno
            ) {
                empnos = await this.resolveOrgTreeManagerForEmp(
                    anchorPurchaserEmpno,
                    mapping.APPROVER_POS_NO.trim(),
                );
            } else if (
                approverType === PurchaserApproverType.ORG_POS &&
                mapping.APPROVER_ORG_ID &&
                mapping.APPROVER_POS_NO
            ) {
                empnos = await this.resolveOrgPosApprovers(
                    mapping.APPROVER_ORG_ID.trim(),
                    mapping.APPROVER_POS_NO.trim(),
                );
            }

            if (empnos.length === 0) continue;

            let bucket = purByOrder.get(mapping.STEP_ORDER);
            if (!bucket) {
                bucket = {
                    mode: mapping.APPROVAL_MODE,
                    approvers: new Map<string, ResolvedApprover>(),
                };
                purByOrder.set(mapping.STEP_ORDER, bucket);
            }

            const defaultLabel =
                approverType === PurchaserApproverType.ORG_TREE_MGR
                    ? `Purchaser Manager (Pos ${mapping.APPROVER_POS_NO})`
                    : approverType === PurchaserApproverType.ORG_POS
                      ? `Purchasing (${mapping.APPROVER_ORG_ID}/${mapping.APPROVER_POS_NO})`
                      : mapping.IS_PRIMARY
                        ? 'Primary Purchaser'
                        : 'Backup Purchaser';

            for (const empno of empnos) {
                if (!bucket.approvers.has(empno)) {
                    bucket.approvers.set(empno, {
                        empno,
                        repEmpno: await this.resolveRep(empno),
                        roleLabel: mapping.ROLE_LABEL || defaultLabel,
                    });
                }
            }
        }

        const purchaserSteps: ResolvedApprovalStep[] = Array.from(
            purByOrder.entries(),
        )
            .sort(([a], [b]) => a - b)
            .map(([stepOrder, bucket]) => {
                const approvers = Array.from(bucket.approvers.values());
                const capvType: '1' | '2' =
                    approvers.length > 1 &&
                    bucket.mode === PurchaserApprovalMode.ANY_IN_GROUP
                        ? '2'
                        : '1';
                return {
                    group: PrApprovalGroup.PUR_GRP,
                    stepOrder,
                    capvType,
                    approvers,
                };
            });

        return {
            requestorGroupNote:
                'Resolved automatically from WEBFORM Org Tree based on REQUESTER_EMPNO',
            budgetSteps,
            purchaserSteps,
        };
    }

    /**
     * Appends Group 2 (BUDGET_GRP: steps 10..19) and Group 3 (PUR_GRP: steps 20..29)
     * after the current tail step (CSTEPNEXTNO = '00') of WEBFORM.FLOW.
     */
    async appendDynamicStepsToFlow(
        formKey: WebformKey,
        resolved: ResolvedThreeGroupFlow,
        formUrl: string,
    ): Promise<void> {
        const dynamicSteps: Array<{
            stepNo: string;
            step: ResolvedApprovalStep;
        }> = [];

        resolved.budgetSteps.forEach((step, idx) => {
            dynamicSteps.push({
                stepNo: String(10 + idx).padStart(2, '0'),
                step,
            });
        });
        resolved.purchaserSteps.forEach((step, idx) => {
            dynamicSteps.push({
                stepNo: String(20 + idx).padStart(2, '0'),
                step,
            });
        });

        if (dynamicSteps.length === 0) {
            return;
        }

        const existingFlows = await this.prRepo.findFlowRows(formKey);
        const tailRows = existingFlows.filter((f) => f.CSTEPNEXTNO === '00');
        if (tailRows.length > 0) {
            const firstDynamicStepNo = dynamicSteps[0].stepNo;
            const tailStepNos = Array.from(
                new Set(tailRows.map((t) => t.CSTEPNO)),
            );
            for (const tailStepNo of tailStepNos) {
                await this.prRepo.updateFlowNextStep(
                    formKey,
                    tailStepNo,
                    firstDynamicStepNo,
                );
            }
        }

        const newFlowRows: Partial<FLOW>[] = [];
        for (let i = 0; i < dynamicSteps.length; i++) {
            const { stepNo, step } = dynamicSteps[i];
            const nextStepNo =
                i < dynamicSteps.length - 1
                    ? dynamicSteps[i + 1].stepNo
                    : '00';
            for (const apv of step.approvers) {
                newFlowRows.push({
                    ...formKey,
                    CSTEPNO: stepNo,
                    CSTEPNEXTNO: nextStepNo,
                    CSTART: '0',
                    CSTEPST: '1', // STEP_NORMAL
                    CTYPE: '3',
                    VPOSNO: '',
                    VAPVNO: apv.empno,
                    VREPNO: apv.repEmpno,
                    VREALAPV: '',
                    CAPVSTNO: '0', // APV_NONE
                    CEXTDATA: step.group,
                    CAPVTYPE: step.capvType,
                    CREJTYPE: '1',
                    CAPPLYALL: '2',
                    VURL: formUrl,
                    VREMARK: '',
                    VREMOTE: '',
                });
            }
        }

        await this.prRepo.saveFlowRows(newFlowRows);
    }

    /**
     * Re-syncs BUDGET_GRP and PUR_GRP steps on Resubmit (e.g., if Budget Line,
     * amount tier, or Cost Center changed while RETURNED).
     */
    async resyncDynamicStepsOnFlow(
        formKey: WebformKey,
        resolved: ResolvedThreeGroupFlow,
        formUrl: string,
    ): Promise<void> {
        await this.prRepo.deleteFlowStepsByExtData(formKey, [
            PrApprovalGroup.BUDGET_GRP,
            PrApprovalGroup.PUR_GRP,
        ]);

        const remainingFlows = await this.prRepo.findFlowRows(formKey);
        const remainingStepNos = new Set(remainingFlows.map((f) => f.CSTEPNO));
        for (const row of remainingFlows) {
            if (
                row.CSTEPNEXTNO !== '00' &&
                !remainingStepNos.has(row.CSTEPNEXTNO)
            ) {
                await this.prRepo.updateFlowNextStep(
                    formKey,
                    row.CSTEPNO,
                    '00',
                );
            }
        }

        await this.appendDynamicStepsToFlow(formKey, resolved, formUrl);
    }
}
