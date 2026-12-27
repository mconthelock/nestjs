import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { ISFORM4_REQUEST } from 'src/common/Entities/webform/table/ISFORM4_REQUEST.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { ISDEV_BENEFIT } from 'src/common/Entities/webform/table/ISDEV_BENEFIT.entity';
import { ISDEV_MANHOURS } from 'src/common/Entities/webform/table/ISDEV_MANHOURS.entity';
import { ISDEV_INVESTMENT } from 'src/common/Entities/webform/table/ISDEV_INVESTMENT.entity';
import { LABORCOST } from 'src/common/Entities/webform/table/LABORCOST.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';

import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { FormDto } from 'src/webform/form/dto/form.dto';

import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsForm4Repository } from './is-form4.repository';
import { SearchIsForm4Dto } from './dto/search-is-form4.dto';
import { AutoCreateIsForm4Dto } from './dto/auto-create-is-form4.dto';
import { SaveIsForm4Dto } from './dto/save-is-form4.dto';

export const BENEFIT_TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export interface DeveloperCostBreakdown {
    DEV_SEQ: number;
    DEV_PIC: string;
    DEV_NAME: string;
    DEV_TITLE: string;
    POSITION_CODE: string;
    POSITION_NAME: string;
    DEV_PLANTIME: number;
    DEV_ACTUALTIME: number;
    LABOR_RATE: number;
    LABOR_COST: number;
}

export interface ProjectFinancialSummary {
    totalDevHours: number;
    devLaborCost: number;
    devLaborCostKBaht: number;
    investmentCost: number;
    investmentCostKBaht: number;
    totalProjectCost: number;
    totalProjectCostKBaht: number;
    estBenefitKBaht: number;
    estBenefitBaht: number;
    estNetBenefitKBaht: number;
    estNetBenefitBaht: number;
    estBenefitByType: Record<number, number>;
    developerBreakdown: DeveloperCostBreakdown[];
}

function round2(value: number): number {
    return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function subtractOneMonth(baseDate: Date): Date {
    const d = new Date(baseDate.getTime());
    const targetDay = d.getDate();
    d.setMonth(d.getMonth() - 1);
    if (d.getDate() < targetDay) {
        d.setDate(0);
    }
    return d;
}

@Injectable()
export class IsForm4Service {
    private readonly logger = new Logger(IsForm4Service.name);

    constructor(
        @InjectRepository(ISFORM4_REQUEST, 'mitsuConnection')
        private readonly reqRepo: Repository<ISFORM4_REQUEST>,
        @InjectRepository(ISDEV_REQUEST, 'mitsuConnection')
        private readonly form1Repo: Repository<ISDEV_REQUEST>,
        @InjectRepository(FORMMST, 'mitsuConnection')
        private readonly formmstRepo: Repository<FORMMST>,
        private readonly repo: IsForm4Repository,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly flowService: FlowService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly formLinkService: FormLinkService,
    ) {}

    private buildFormUrl(baseUrl: string | null, k: FormDto): string {
        const page = baseUrl || 'http://localhost/form/isform/FORM-4/form/main';
        const sep = page.includes('?') ? '&' : '?';
        return `${page}${sep}no=${k.NFRMNO}&orgNo=${k.VORGNO}&y=${k.CYEAR}&y2=${k.CYEAR2}&runNo=${k.NRUNNO}`;
    }

    private async getForm4Master(): Promise<FORMMST> {
        const mst = await this.formmstRepo.findOne({
            where: { VANAME: 'IS-FORM4', CSTATUS: '1' },
        });
        if (mst) return mst;

        const fallback = await this.formmstRepo.findOne({
            where: { NNO: 4, VORGNO: '050601', CYEAR: '23', CSTATUS: '1' },
        });
        if (!fallback) {
            throw new NotFoundException(
                "Form master 'IS-FORM4' (NNO=4, VORGNO='050601', CYEAR='23') not found in WEBFORM.FORMMST",
            );
        }
        return fallback;
    }

    resolveLaborCostRate(
        posCode: string | null | undefined,
        targetYear: number,
        laborCosts: LABORCOST[],
    ): number {
        const code = String(posCode ?? '').trim();
        if (!code || !Array.isArray(laborCosts) || laborCosts.length === 0) return 0;

        const exact = laborCosts.find(
            (c) => Number(c.FYEAR) === targetYear && String(c.POSITION ?? '').trim() === code,
        );
        if (exact) return Number(exact.COST) || 0;

        const fallback = laborCosts
            .filter((c) => String(c.POSITION ?? '').trim() === code)
            .sort((a, b) => Number(b.FYEAR) - Number(a.FYEAR))[0];
        return fallback ? Number(fallback.COST) || 0 : 0;
    }

    computeProjectFinancials(params: {
        form1: ISDEV_REQUEST;
        developers: ISDEV_DEVELOPER[];
        benefits: ISDEV_BENEFIT[];
        manhours: ISDEV_MANHOURS[];
        investments: ISDEV_INVESTMENT[];
        laborCosts: LABORCOST[];
        userMap: Map<string, User>;
    }): ProjectFinancialSummary {
        const { form1, developers, benefits, manhours, investments, laborCosts, userMap } = params;

        const refDate = form1.DEV_END_ACTUAL ? new Date(form1.DEV_END_ACTUAL) : new Date();
        const targetYear = Number.isNaN(refDate.getTime())
            ? new Date().getFullYear()
            : refDate.getFullYear();

        let totalDevHours = 0;
        let devLaborCost = 0;
        const developerBreakdown: DeveloperCostBreakdown[] = [];

        for (const dev of developers || []) {
            const devUser = lookupUser(userMap, dev.DEV_PIC);
            const posCode = String(devUser?.SPOSCODE ?? '').trim();
            const posName = String(devUser?.SPOSITION || devUser?.SPOSNAME || posCode || '-').trim();
            const actualHours = Number(dev.DEV_ACTUALTIME) || 0;
            const planHours = Number(dev.DEV_PLANTIME) || 0;
            const rate = this.resolveLaborCostRate(posCode, targetYear, laborCosts);
            const cost = round2(actualHours * rate);

            totalDevHours += actualHours;
            devLaborCost += cost;

            developerBreakdown.push({
                DEV_SEQ: Number(dev.DEV_SEQ) || 0,
                DEV_PIC: String(dev.DEV_PIC ?? '').trim(),
                DEV_NAME: String(devUser?.SNAME || dev.DEV_PIC || '-').trim(),
                DEV_TITLE: String(dev.DEV_TITLE ?? '').trim(),
                POSITION_CODE: posCode,
                POSITION_NAME: posName,
                DEV_PLANTIME: round2(planHours),
                DEV_ACTUALTIME: round2(actualHours),
                LABOR_RATE: round2(rate),
                LABOR_COST: cost,
            });
        }

        totalDevHours = round2(totalDevHours);
        devLaborCost = round2(devLaborCost);

        let investmentCost = 0;
        for (const inv of investments || []) {
            investmentCost += (Number(inv.QTY) || 0) * (Number(inv.PRICE) || 0);
        }
        investmentCost = round2(investmentCost);

        const totalProjectCost = round2(devLaborCost + investmentCost);
        const devLaborCostKBaht = round2(devLaborCost / 1000);
        const investmentCostKBaht = round2(investmentCost / 1000);
        const totalProjectCostKBaht = round2(totalProjectCost / 1000);

        // Compute labor saving from ISDEV_MANHOURS (Baht -> KBath)
        let manhoursSavingBaht = 0;
        for (const mh of manhours || []) {
            const diff = (Number(mh.HOURS_PRESENT) || 0) - (Number(mh.HOURS_AFTER) || 0);
            manhoursSavingBaht += diff * (Number(mh.COST) || 0);
        }
        const manhoursSavingKBaht = round2(manhoursSavingBaht / 1000);

        const estBenefitByType: Record<number, number> = {};
        for (const id of BENEFIT_TYPE_IDS) {
            estBenefitByType[id] = 0;
        }

        let hasBenefitType4 = false;
        for (const bf of benefits || []) {
            const typeId = Number(bf.BENEFIT_TYPE);
            if (!Number.isFinite(typeId)) continue;
            const diff = round2((Number(bf.BENEFIT_CURRENT) || 0) - (Number(bf.BENEFIT_AFTER) || 0));
            if (typeId === 4 && diff !== 0) {
                hasBenefitType4 = true;
            }
            estBenefitByType[typeId] = round2((estBenefitByType[typeId] || 0) + diff);
        }

        // Avoid double-counting BENEFIT_TYPE = 4 (Labor Cost): use manhours only when type 4 is absent/zero
        if (!hasBenefitType4 && manhoursSavingKBaht !== 0) {
            estBenefitByType[4] = manhoursSavingKBaht;
        }

        const estBenefitKBaht = round2(
            Object.values(estBenefitByType).reduce((sum, val) => sum + (Number(val) || 0), 0),
        );
        const estBenefitBaht = round2(estBenefitKBaht * 1000);
        const estNetBenefitKBaht = round2(estBenefitKBaht - totalProjectCostKBaht);
        const estNetBenefitBaht = round2(estNetBenefitKBaht * 1000);

        return {
            totalDevHours,
            devLaborCost,
            devLaborCostKBaht,
            investmentCost,
            investmentCostKBaht,
            totalProjectCost,
            totalProjectCostKBaht,
            estBenefitKBaht,
            estBenefitBaht,
            estNetBenefitKBaht,
            estNetBenefitBaht,
            estBenefitByType,
            developerBreakdown,
        };
    }

    async search(q: SearchIsForm4Dto) {
        const qb = this.reqRepo
            .createQueryBuilder('f4')
            .leftJoinAndSelect('f4.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('f4.form1', 'form1')
            .leftJoinAndSelect('form1.form', 'form1Form')
            .leftJoinAndSelect('form1Form.formmst', 'form1Formmst')
            .orderBy('f4.NRUNNO', 'DESC');

        if (q && typeof (q as any).flow === 'object') {
            qb.leftJoin('form.flow', 'flow');
        }

        await applyDynamicFilters(qb, q, 'f4');
        const rows = await qb.getMany();
        if (rows.length === 0) return rows;

        const form4Keys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const form1Keys = rows
            .filter((r) => r.form1)
            .map((r) => ({
                NFRMNO: r.form1.NFRMNO,
                VORGNO: r.form1.VORGNO,
                CYEAR: r.form1.CYEAR,
                CYEAR2: r.form1.CYEAR2,
                NRUNNO: r.form1.NRUNNO,
            }));

        const [
            flows,
            actualBenefits,
            developers,
            benefits,
            manhours,
            investments,
            laborCosts,
            devices,
        ] = await Promise.all([
            this.repo.findFlowsByFormKeys(form4Keys),
            this.repo.findActualBenefitsByFormKeys(form4Keys),
            this.repo.findDevelopersByFormKeys(form1Keys),
            this.repo.findBenefitsByFormKeys(form1Keys),
            this.repo.findManhoursByFormKeys(form1Keys),
            this.repo.findInvestmentsByFormKeys(form1Keys),
            this.repo.listLaborCosts(),
            this.repo.listDevices(),
        ]);

        const empNos: Array<string | null | undefined> = [];
        for (const r of rows) {
            empNos.push(r.EVALUATED_BY, r.form1?.REQ_PIC, r.form1?.form?.VREQNO);
        }
        for (const d of developers) {
            empNos.push(d.DEV_PIC);
        }
        const userMap = await this.repo.findUsersByEmpNos(empNos);

        const deviceMap = new Map<string, string>();
        for (const dev of devices) {
            deviceMap.set(String(dev.DNO), String(dev.DEVICE ?? ''));
        }

        const flowsByKey = groupByFormKey(flows);
        const actualBenefitsByKey = groupByFormKey(actualBenefits);
        const devsByF1Key = groupByFormKey(developers);
        const benefitsByF1Key = groupByFormKey(benefits);
        const manhoursByF1Key = groupByFormKey(manhours);
        const investmentsByF1Key = groupByFormKey(investments);

        for (const row of rows as any[]) {
            const f4Key = makeFormKey(row);
            if (row.form) {
                row.form.flow = flowsByKey.get(f4Key) ?? [];
            }
            row.actualBenefits = actualBenefitsByKey.get(f4Key) ?? [];
            row.evaluatorInfo = lookupUser(userMap, row.EVALUATED_BY);

            if (row.form1) {
                const f1Key = makeFormKey(row.form1);
                const f1Devs = devsByF1Key.get(f1Key) ?? [];
                const f1Benefits = benefitsByF1Key.get(f1Key) ?? [];
                const f1Manhours = manhoursByF1Key.get(f1Key) ?? [];
                const f1Investments = investmentsByF1Key.get(f1Key) ?? [];

                row.form1.requester = lookupUser(
                    userMap,
                    row.form1.REQ_PIC || row.form1.form?.VREQNO,
                );
                row.form1.developers = f1Devs.map((d: any) => ({
                    ...d,
                    info: lookupUser(userMap, d.DEV_PIC),
                }));
                row.form1.benefits = f1Benefits;
                row.form1.manhours = f1Manhours;
                row.form1.investments = f1Investments.map((inv: any) => ({
                    ...inv,
                    DEVICE_NAME: deviceMap.get(String(inv.DEVICE)) || String(inv.DEVICE ?? '-'),
                    TOTAL_COST: round2((Number(inv.QTY) || 0) * (Number(inv.PRICE) || 0)),
                }));

                row.financials = this.computeProjectFinancials({
                    form1: row.form1,
                    developers: f1Devs,
                    benefits: f1Benefits,
                    manhours: f1Manhours,
                    investments: f1Investments,
                    laborCosts,
                    userMap,
                });
            }
        }

        return rows;
    }

    async findByForm1(q: {
        REF_NFRMNO: number;
        REF_VORGNO: string;
        REF_CYEAR: string;
        REF_CYEAR2: string;
        REF_NRUNNO: number;
    }) {
        return this.search(q);
    }

    /**
     * Auto-create 1 IS-FORM4 referencing a completed FORM-1 / IS-DEV (idempotent per FORM-1).
     * Creates directly in Waiting Approve (CST = '1') assigned to FORM-1 REQBY.
     */
    async autoCreateFromForm1(dto: AutoCreateIsForm4Dto, ip = '127.0.0.1') {
        const mst = await this.getForm4Master();

        const form1Key: FormDto = {
            NFRMNO: Number(dto.REF_NFRMNO),
            VORGNO: String(dto.REF_VORGNO).trim(),
            CYEAR: String(dto.REF_CYEAR).trim(),
            CYEAR2: String(dto.REF_CYEAR2).trim(),
            NRUNNO: Number(dto.REF_NRUNNO),
        };

        const form1 = await this.form1Repo.findOne({
            where: form1Key,
            relations: ['form'],
        });
        if (!form1) {
            throw new NotFoundException('Reference FORM-1 / IS-DEV not found in ISDEV_REQUEST');
        }

        // Idempotency: 1 active IS-FORM4 per FORM-1
        const existingList = await this.repo.findByRefForm1({
            REF_NFRMNO: form1Key.NFRMNO,
            REF_VORGNO: form1Key.VORGNO,
            REF_CYEAR: form1Key.CYEAR,
            REF_CYEAR2: form1Key.CYEAR2,
            REF_NRUNNO: form1Key.NRUNNO,
        });

        const activeExisting = existingList.find(
            (item) => item.form && String(item.form.CST) !== '3',
        );
        if (activeExisting) {
            const existingKey: FormDto = {
                NFRMNO: activeExisting.NFRMNO,
                VORGNO: activeExisting.VORGNO,
                CYEAR: activeExisting.CYEAR,
                CYEAR2: activeExisting.CYEAR2,
                NRUNNO: activeExisting.NRUNNO,
            };
            return {
                status: true,
                idempotent: true,
                formKey: existingKey,
                formUrl: this.buildFormUrl(mst.VFORMPAGE, existingKey),
            };
        }

        const reqBy = String(form1.REQ_PIC || form1.form?.VREQNO || '').trim();
        const inputBy = String(dto.CREATED_BY || reqBy).trim();
        if (!reqBy) {
            throw new BadRequestException(
                'Unable to resolve FORM-1 REQBY (REQ_PIC / VREQNO) for IS-FORM4 creation',
            );
        }

        const [developers, benefits, manhours, investments, laborCosts] = await Promise.all([
            this.repo.findDevelopersByFormKeys([form1Key]),
            this.repo.findBenefitsByFormKeys([form1Key]),
            this.repo.findManhoursByFormKeys([form1Key]),
            this.repo.findInvestmentsByFormKeys([form1Key]),
            this.repo.listLaborCosts(),
        ]);

        const userMap = await this.repo.findUsersByEmpNos(developers.map((d) => d.DEV_PIC));
        const financials = this.computeProjectFinancials({
            form1,
            developers,
            benefits,
            manhours,
            investments,
            laborCosts,
            userMap,
        });

        const form1No = await this.formService.getFormno(form1Key).catch(() => '');

        // Create directly in Wait for Approve (no DRAFT flag -> CST = '1', Step 01 CSTEPST = '3')
        const createRes: any = await this.formCreateService.create(
            {
                NFRMNO: mst.NNO,
                VORGNO: mst.VORGNO,
                CYEAR: mst.CYEAR,
                REQBY: reqBy,
                INPUTBY: inputBy,
                REMARK: `Post-Implementation Evaluation for ${form1No || 'FORM-1'} (${form1.TITLE || ''})`.trim(),
            },
            ip,
        );

        if (!createRes?.status) {
            throw new BadRequestException(
                createRes?.message?.message ||
                    createRes?.message ||
                    'Failed to create IS-FORM4',
            );
        }

        const form4Key: FormDto = {
            NFRMNO: Number(createRes.data?.NFRMNO ?? mst.NNO),
            VORGNO: String(createRes.data?.VORGNO ?? mst.VORGNO),
            CYEAR: String(createRes.data?.CYEAR ?? mst.CYEAR),
            CYEAR2: String(createRes.data?.CYEAR2 ?? new Date().getFullYear()),
            NRUNNO: Number(createRes.data?.NRUNNO),
        };

        // Route Step 01 directly to FORM-1 REQBY's Wait for Approve queue
        await this.flowService.updateFlow({
            condition: { ...form4Key, CEXTDATA: '01' },
            VAPVNO: reqBy,
        });

        const now = new Date();
        await this.repo.saveRequest({
            ...form4Key,
            REF_NFRMNO: form1Key.NFRMNO,
            REF_VORGNO: form1Key.VORGNO,
            REF_CYEAR: form1Key.CYEAR,
            REF_CYEAR2: form1Key.CYEAR2,
            REF_NRUNNO: form1Key.NRUNNO,
            TOTAL_DEV_HOURS: financials.totalDevHours,
            DEV_LABOR_COST: financials.devLaborCost,
            INVESTMENT_COST: financials.investmentCost,
            TOTAL_PROJECT_COST: financials.totalProjectCost,
            EST_BENEFIT_KBAHT: financials.estBenefitKBaht,
            EST_NET_BENEFIT_KBAHT: financials.estNetBenefitKBaht,
            ACTUAL_BENEFIT_KBAHT: null,
            ACTUAL_NET_BENEFIT_KBAHT: null,
            EVALUATION_RESULT: null,
            ACTUAL_USAGE_NOTE: null,
            REMARK: null,
            PROJECT_COMPLETED_AT: form1.DEV_END_ACTUAL ?? null,
            EVALUATED_BY: null,
            EVALUATED_AT: null,
            STATUS: 1,
            CREATED_BY: inputBy,
            CREATED_AT: now,
            UPDATED_BY: inputBy,
            UPDATED_AT: now,
        });

        await this.repo.replaceActualBenefits(
            form4Key,
            BENEFIT_TYPE_IDS.map((typeId) => ({
                BENEFIT_TYPE: typeId,
                EST_BENEFIT_KBAHT: financials.estBenefitByType[typeId] ?? 0,
                ACTUAL_BENEFIT_KBAHT: 0,
                REMARK: null,
            })),
        );

        if (form1No) {
            const form4No = await this.formService.getFormno(form4Key).catch(() => '');
            if (form4No) {
                await this.formLinkService.create({
                    VFORM1: form1No,
                    VFORM2: form4No,
                });
            }
        }

        return {
            status: true,
            idempotent: false,
            formKey: form4Key,
            formUrl: this.buildFormUrl(mst.VFORMPAGE, form4Key),
            assignedTo: reqBy,
            financials,
        };
    }

    /**
     * Daily Cron Job: automatically creates IS-FORM4 for FORM-1 / IS-DEV projects
     * that have been Completed (STATUS = 8) for at least 1 month.
     */
    @Cron(CronExpression.EVERY_DAY_AT_1AM)
    async autoCreateDueEvaluations(referenceDate = new Date()) {
        const cutoffDate = subtractOneMonth(referenceDate);
        const candidates = await this.repo.findEligibleCompletedProjects(cutoffDate);

        let created = 0;
        let skipped = 0;
        let failed = 0;
        const errors: Array<{ formKey: string; message: string }> = [];

        for (const project of candidates) {
            const refKey: AutoCreateIsForm4Dto = {
                REF_NFRMNO: Number(project.NFRMNO),
                REF_VORGNO: String(project.VORGNO).trim(),
                REF_CYEAR: String(project.CYEAR).trim(),
                REF_CYEAR2: String(project.CYEAR2).trim(),
                REF_NRUNNO: Number(project.NRUNNO),
                CREATED_BY: String(project.REQ_PIC || project.form?.VREQNO || '').trim() || undefined,
            };

            try {
                const res = await this.autoCreateFromForm1(refKey, '127.0.0.1');
                if (res.idempotent) {
                    skipped++;
                } else {
                    created++;
                }
            } catch (error) {
                failed++;
                const keyStr = makeFormKey(project);
                const message = error?.message || 'Unknown error';
                errors.push({ formKey: keyStr, message });
                this.logger.error(
                    `Failed to auto-create IS-FORM4 for ${keyStr}: ${message}`,
                );
            }
        }

        if (created > 0 || failed > 0) {
            this.logger.log(
                `IS-FORM4 auto-create job (cutoff <= ${cutoffDate.toISOString().slice(0, 10)}): checked=${candidates.length}, created=${created}, skipped=${skipped}, failed=${failed}`,
            );
        }

        return {
            cutoffDate: cutoffDate.toISOString(),
            checked: candidates.length,
            created,
            skipped,
            failed,
            errors,
        };
    }

    private computeActualTotals(existing: ISFORM4_REQUEST, dto: SaveIsForm4Dto) {
        const items = Array.isArray(dto.actualBenefits) ? dto.actualBenefits : null;
        let actualBenefitKBaht: number;

        if (items && items.length > 0) {
            actualBenefitKBaht = round2(
                items.reduce((sum, item) => sum + (Number(item.ACTUAL_BENEFIT_KBAHT) || 0), 0),
            );
        } else if (dto.ACTUAL_BENEFIT_KBAHT !== undefined && dto.ACTUAL_BENEFIT_KBAHT !== null) {
            actualBenefitKBaht = round2(Number(dto.ACTUAL_BENEFIT_KBAHT) || 0);
        } else {
            actualBenefitKBaht = round2(Number(existing.ACTUAL_BENEFIT_KBAHT) || 0);
        }

        const totalProjectCostKBaht = round2((Number(existing.TOTAL_PROJECT_COST) || 0) / 1000);
        const actualNetBenefitKBaht = round2(actualBenefitKBaht - totalProjectCostKBaht);

        return {
            items,
            actualBenefitKBaht,
            actualNetBenefitKBaht,
        };
    }

    async save(dto: SaveIsForm4Dto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findRequestOne(formKey);
        if (!existing) {
            throw new NotFoundException('IS-FORM4 record not found');
        }

        const { items, actualBenefitKBaht, actualNetBenefitKBaht } = this.computeActualTotals(
            existing,
            dto,
        );

        const now = new Date();
        await this.repo.saveRequest({
            ...existing,
            ACTUAL_BENEFIT_KBAHT: actualBenefitKBaht,
            ACTUAL_NET_BENEFIT_KBAHT: actualNetBenefitKBaht,
            EVALUATION_RESULT: dto.EVALUATION_RESULT ?? existing.EVALUATION_RESULT,
            ACTUAL_USAGE_NOTE: dto.ACTUAL_USAGE_NOTE ?? existing.ACTUAL_USAGE_NOTE,
            REMARK: dto.REMARK ?? existing.REMARK,
            UPDATED_BY: dto.EMPNO || existing.UPDATED_BY,
            UPDATED_AT: now,
        });

        if (items && items.length > 0) {
            await this.repo.replaceActualBenefits(
                formKey,
                items.map((item) => ({
                    BENEFIT_TYPE: Number(item.BENEFIT_TYPE),
                    EST_BENEFIT_KBAHT: round2(Number(item.EST_BENEFIT_KBAHT) || 0),
                    ACTUAL_BENEFIT_KBAHT: round2(Number(item.ACTUAL_BENEFIT_KBAHT) || 0),
                    REMARK: item.REMARK ?? null,
                })),
            );
        }

        const updated = await this.search(formKey);
        return {
            status: true,
            message: 'IS-FORM4 evaluation saved successfully',
            data: updated[0] ?? null,
        };
    }

    async submit(ip: string, dto: SaveIsForm4Dto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findRequestOne(formKey);
        if (!existing) {
            throw new NotFoundException('IS-FORM4 record not found');
        }

        const empno = String(dto.EMPNO ?? '').trim();
        if (!empno) {
            throw new BadRequestException('EMPNO is required to submit evaluation');
        }

        const action = String(dto.ACTION || 'approve').trim().toLowerCase();
        const { items, actualBenefitKBaht, actualNetBenefitKBaht } = this.computeActualTotals(
            existing,
            dto,
        );

        const now = new Date();
        const nextStatus = action === 'approve' ? 2 : 3;

        await this.repo.saveRequest({
            ...existing,
            ACTUAL_BENEFIT_KBAHT: actualBenefitKBaht,
            ACTUAL_NET_BENEFIT_KBAHT: actualNetBenefitKBaht,
            EVALUATION_RESULT: dto.EVALUATION_RESULT ?? existing.EVALUATION_RESULT,
            ACTUAL_USAGE_NOTE: dto.ACTUAL_USAGE_NOTE ?? existing.ACTUAL_USAGE_NOTE,
            REMARK: dto.REMARK ?? existing.REMARK,
            EVALUATED_BY: empno,
            EVALUATED_AT: now,
            STATUS: nextStatus,
            UPDATED_BY: empno,
            UPDATED_AT: now,
        });

        if (items && items.length > 0) {
            await this.repo.replaceActualBenefits(
                formKey,
                items.map((item) => ({
                    BENEFIT_TYPE: Number(item.BENEFIT_TYPE),
                    EST_BENEFIT_KBAHT: round2(Number(item.EST_BENEFIT_KBAHT) || 0),
                    ACTUAL_BENEFIT_KBAHT: round2(Number(item.ACTUAL_BENEFIT_KBAHT) || 0),
                    REMARK: item.REMARK ?? null,
                })),
            );
        }

        const actionRes = await this.doactionFlowService.doAction(
            {
                ...formKey,
                ACTION: action,
                EMPNO: empno,
                REMARK: dto.REMARK ?? '',
            },
            ip,
        );

        if (!actionRes?.status) {
            throw new BadRequestException(actionRes?.message || 'Failed to execute workflow action');
        }

        const updated = await this.search(formKey);
        return {
            status: true,
            message:
                action === 'approve'
                    ? 'Evaluation submitted and approved successfully'
                    : `Evaluation ${action}ed successfully`,
            data: updated[0] ?? null,
        };
    }
}
