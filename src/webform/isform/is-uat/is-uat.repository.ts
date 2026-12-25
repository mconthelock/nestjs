import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISUAT_REQUEST } from 'src/common/Entities/webform/table/ISUAT_REQUEST.entity';
import { ISUAT_TESTER } from 'src/common/Entities/webform/table/ISUAT_TESTER.entity';
import { ISUAT_CHECKSHEET } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET.entity';
import { ISUAT_CHECKSHEET_RESULT } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET_RESULT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';

export interface TesterApprover {
    VAPVNO: string;
    VREPNO: string;
}

@Injectable()
export class IsUatRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISUAT_REQUEST>) {
        const repo = this.getRepository(ISUAT_REQUEST);
        return repo.save(repo.create(data));
    }

    async replaceTesters(formKey: FormDto, testers: Partial<ISUAT_TESTER>[]) {
        const repo = this.getRepository(ISUAT_TESTER);
        await repo.delete({
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
        });
        if (!testers.length) return [];
        return repo.save(testers.map((item) => repo.create(item)));
    }

    async replaceChecksheets(formKey: FormDto, items: Partial<ISUAT_CHECKSHEET>[]) {
        const repo = this.getRepository(ISUAT_CHECKSHEET);
        await repo.delete({
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
        });
        if (!items.length) return [];
        return repo.save(items.map((item) => repo.create(item)));
    }

    async findFlowsByFormKey(formKey: FormDto): Promise<FLOW[]> {
        return this.getRepository(FLOW).find({
            where: {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
            },
        });
    }

    /**
     * Replace a single placeholder tester step in FLOW with N co-approval rows
     * (exact count = approvers.length). When multiple testers are selected,
     * CAPVTYPE = '3' (APV_TYPE_MULTIPLE_CO) and CAPPLYALL = '0' so every tester
     * must independently approve before the flow advances.
     */
    async replaceTesterFlowStep(
        formKey: FormDto,
        templateStep: FLOW,
        approvers: TesterApprover[],
    ): Promise<FLOW[]> {
        const flowRepo = this.getRepository(FLOW);
        await flowRepo.delete({
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
            CSTEPNO: templateStep.CSTEPNO,
        });

        const apvType = approvers.length > 1 ? '3' : templateStep.CAPVTYPE || '1';
        const rows = approvers.map((approver) =>
            flowRepo.create({
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
                CSTEPNO: templateStep.CSTEPNO,
                CSTEPNEXTNO: templateStep.CSTEPNEXTNO,
                CSTART: templateStep.CSTART ?? '0',
                CSTEPST: templateStep.CSTEPST ?? '3',
                CTYPE: templateStep.CTYPE ?? '3',
                VPOSNO: templateStep.VPOSNO ?? '',
                VAPVNO: approver.VAPVNO,
                VREPNO: approver.VREPNO,
                CAPVSTNO: '0',
                CEXTDATA: templateStep.CEXTDATA ?? '10',
                CAPVTYPE: apvType,
                CREJTYPE: templateStep.CREJTYPE ?? '1',
                CAPPLYALL: '0',
                VURL: templateStep.VURL ?? '',
            }),
        );

        return flowRepo.save(rows);
    }

    /**
     * Fallback when IS-UAT FLOWMST has no non-requester steps:
     * link requester step ('--') -> step '19' -> '00' with N tester approval rows.
     */
    async createFallbackTesterFlowStep(
        formKey: FormDto,
        vurl: string,
        approvers: TesterApprover[],
    ): Promise<FLOW[]> {
        const flowRepo = this.getRepository(FLOW);
        const stepNo = '19';

        await flowRepo.update(
            {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
                CSTEPNO: '--',
            },
            { CSTEPNEXTNO: stepNo },
        );

        const apvType = approvers.length > 1 ? '3' : '1';
        const rows = approvers.map((approver) =>
            flowRepo.create({
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
                CSTEPNO: stepNo,
                CSTEPNEXTNO: '00',
                CSTART: '0',
                CSTEPST: '3',
                CTYPE: '3',
                VPOSNO: '',
                VAPVNO: approver.VAPVNO,
                VREPNO: approver.VREPNO,
                CAPVSTNO: '0',
                CEXTDATA: '10',
                CAPVTYPE: apvType,
                CREJTYPE: '1',
                CAPPLYALL: '0',
                VURL: vurl || '',
            }),
        );

        return flowRepo.save(rows);
    }

    async findFormMasterByKey(nfrmno: number, vorgno: string, cyear: string) {
        return this.getRepository(FORMMST).findOne({
            where: { NNO: nfrmno, VORGNO: vorgno, CYEAR: cyear },
        });
    }

    async findFormMasterByVaname(vaname: string) {
        return this.getRepository(FORMMST).findOne({
            where: { VANAME: vaname, CSTATUS: '1' },
        });
    }

    async findForm1One(form1Key: FormDto) {
        return this.getRepository(ISDEV_REQUEST).findOne({
            where: {
                NFRMNO: form1Key.NFRMNO,
                VORGNO: form1Key.VORGNO,
                CYEAR: form1Key.CYEAR,
                CYEAR2: form1Key.CYEAR2,
                NRUNNO: form1Key.NRUNNO,
            },
        });
    }

    async findDeveloper(form1Key: FormDto, devPic: string) {
        return this.getRepository(ISDEV_DEVELOPER).findOne({
            where: {
                NFRMNO: form1Key.NFRMNO,
                VORGNO: form1Key.VORGNO,
                CYEAR: form1Key.CYEAR,
                CYEAR2: form1Key.CYEAR2,
                NRUNNO: form1Key.NRUNNO,
                DEV_PIC: devPic,
            },
        });
    }

    async findFlowsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(FLOW), keys);
    }

    async findFilesByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(IS_FILE), keys);
    }

    async findChecksheetsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISUAT_CHECKSHEET), keys);
    }

    async findChecksheetResultsByFormKeys(
        keys: Array<Partial<FormCompositeKey> | null | undefined>,
    ): Promise<ISUAT_CHECKSHEET_RESULT[]> {
        try {
            return await fetchByFormKeys(this.getRepository(ISUAT_CHECKSHEET_RESULT), keys);
        } catch (err: any) {
            const msg = String(err?.message || '').toLowerCase();
            if (
                msg.includes("doesn't exist") ||
                msg.includes('does not exist') ||
                msg.includes('ora-00942')
            ) {
                return [];
            }
            throw err;
        }
    }

    async replaceTesterChecksheetResults(
        formKey: FormDto,
        testerEmpno: string,
        items: Partial<ISUAT_CHECKSHEET_RESULT>[],
    ) {
        const repo = this.getRepository(ISUAT_CHECKSHEET_RESULT);
        await repo.delete({
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
            TESTER_EMPNO: testerEmpno,
        });
        if (!items.length) return [];
        return repo.save(items.map((item) => repo.create(item)));
    }

    async updateChecksheetItemResult(
        formKey: FormDto,
        seq: number,
        patch: Partial<ISUAT_CHECKSHEET>,
    ) {
        return this.getRepository(ISUAT_CHECKSHEET).update(
            {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
                SEQ: seq,
            },
            patch,
        );
    }

    async updateTesterStatus(
        formKey: FormDto,
        testerEmpno: string,
        patch: Partial<ISUAT_TESTER>,
    ) {
        const repo = this.getRepository(ISUAT_TESTER);
        const existing = await repo.findOne({
            where: {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
                TESTER_EMPNO: testerEmpno,
            },
        });
        if (!existing) {
            return repo.save(
                repo.create({
                    ...formKey,
                    TESTER_EMPNO: testerEmpno,
                    TEST_STATUS: patch.TEST_STATUS || 'PENDING',
                    CHECKED_AT: patch.CHECKED_AT ?? new Date(),
                    REMARK: patch.REMARK ?? null,
                    CREATED_AT: new Date(),
                }),
            );
        }
        await repo.update(
            {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
                TESTER_EMPNO: testerEmpno,
            },
            patch,
        );
        return { ...existing, ...patch };
    }

    async findUsersByEmpNos(empNos: Array<string | null | undefined>) {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }
}
