import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { Brackets, DataSource, In, Not } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { UpdateFlowDto } from './dto/update-flow.dto';
import { SearchFlowDto } from './dto/search-flow.dto';
import { getSafeFields } from 'src/common/utils/Fields.utils';
import { CreateFlowDto } from './dto/create-flow.dto';
import { FormDto } from '../form/dto/form.dto';
import { empnoFormDto } from '../form/dto/empno-form.dto';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { STEPMST } from 'src/common/Entities/webform/table/STEPMST.entity';
import { EMAILACK } from 'src/common/Entities/webform/table/EMAILACK.entity';
import { AEmployee } from 'src/common/Entities/amec/table/AEMPLOYEE.entity';
import { PPOSITION } from 'src/common/Entities/amec/table/PPOSITION.entity';
import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';

@Injectable()
export class FlowRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    private readonly APV_TYPE_SINGLE = '1';
    private readonly APV_TYPE_MULTIPLE_CAN = '2';
    private readonly APV_TYPE_MULTIPLE_CO = '3';
    private readonly APV_TYPE_MULTIPLE = '3';
    private readonly APPLY_ALL_NONE = '0';
    private readonly APPLY_ALL_APV = '1';
    private readonly APPLY_ALL_REJ = '2';
    private readonly APPLY_ALL_BOTH = '3';
    private readonly APV_NONE = '0';
    private readonly APV_APPROVE = '1';
    private readonly APV_REJECT = '2';
    private readonly APV_UNKNOWN = '3';
    private readonly APV_RETURN = '4';
    private readonly STEP_NOT_USE = '0';
    private readonly STEP_USE = '1';
    private readonly STEP_NORMAL = '1';
    private readonly STEP_WAIT = '2';
    private readonly STEP_READY = '3';
    private readonly STEP_PASS = '4';
    private readonly STEP_APPROVE = '5';
    private readonly STEP_REJECT = '6';
    private readonly STEP_SKIP = '7';
    private readonly STEP_DIE = '8';
    private readonly STEP_RETURN = '9';
    private readonly FLOW_PREPARE = '0';
    private readonly FLOW_ON_GOING = '1';
    private readonly FLOW_RUNNING = '1';
    private readonly FLOW_APPROVE = '2';
    private readonly FLOW_REJECT = '3';

    private readonly FLOW_FIELDS = this.manager
        .getRepository(FLOW)
        .metadata.columns.map((c) => c.propertyName);

    create(dto: CreateFlowDto) {
        return this.getRepository(FLOW).save(dto);
    }

    update(condition: any, data: UpdateFlowDto) {
        return this.manager.getRepository(FLOW).update(condition, data);
    }

    delete(dto: UpdateFlowDto) {
        return this.manager.getRepository(FLOW).delete(dto);
    }

    async reAlignFlow(dto: UpdateFlowDto) {
        return await this.manager
            .getRepository(FLOW)
            .createQueryBuilder()
            .update()
            .set({ CSTEPST: () => 'CSTEPST - 1' })
            .where(dto)
            .andWhere('CSTEPST > 1')
            .andWhere('CSTEPST < 5')
            .execute();
    }

    getFlow(dto: SearchFlowDto) {
        const query = this.manager
            .getRepository(FLOW)
            .createQueryBuilder('flow')
            .distinct(dto.distinct == true); // เปิด distinct

        for (const key in dto) {
            if (dto[key] == null || key == 'distinct') continue;

            if (key === 'CAPVSTNO') {
                if (Array.isArray(dto[key])) {
                    query.andWhere(`flow.${key} IN (:...${key})`, {
                        [key]: dto[key],
                    });
                } else {
                    query.andWhere(`flow.${key} = :${key}`, {
                        [key]: dto[key],
                    });
                }
            } else if (key === 'fields') {
                const select = getSafeFields(dto.fields, this.FLOW_FIELDS);
                select.length > 0 && query.select(select.map((f) => `flow.${f}`));
            } else {
                query.andWhere(`flow.${key} = :${key}`, { [key]: dto[key] });
            }
        }
        return query.getMany();
    }

    getFlowTree(form: FormDto) {
        // return this.manager.getRepository(FLOW).query(
        //     `
        //     SELECT DISTINCT LEVEL, CSTEPNO, CSTEPNEXTNO, CSTEPST, CEXTDATA, VAPVNO, SRECMAIL, NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, SNAME, VNAME, DAPVDATE, CAPVTIME, VREMARK,  VREPNO, VREALAPV
        //     FROM FLOW, AMECUSERALL, stepmst  WHERE  FLOW.VAPVNO = SEMPNO and flow.CSTEPNO = cno
        //     start with CSTART = '1' and
        //     NFRMNO = :1 and VORGNO = :2 and CYEAR = :3
        //     and CYEAR2 = :4 and NRUNNO = :5
        //     connect by
        //     NFRMNO = prior NFRMNO and VORGNO = prior VORGNO and CYEAR = prior CYEAR
        //     and CYEAR2 = prior CYEAR2 and NRUNNO = prior NRUNNO
        //     and CSTEPNO = prior CSTEPNEXTNO
        //     order by level
        // `,
        //     [form.NFRMNO, form.VORGNO, form.CYEAR, form.CYEAR2, form.NRUNNO],
        // );
        return this.manager.getRepository(FLOW).query(
            `
            SELECT  F.LV AS "LEVEL", F.CSTEPNO, F.CSTEPNEXTNO, F.CSTEPST, F.CEXTDATA, F.CTYPE, F.VAPVNO, E.SRECMAIL,
                    F.NFRMNO, F.VORGNO, F.CYEAR, F.CYEAR2, F.NRUNNO, E.SNAME, S.VNAME,
                    F.DAPVDATE, F.CAPVTIME, F.VREMARK, F.VREPNO, F.VREALAPV
            FROM (
                SELECT LEVEL AS LV, FLOW.*
                FROM WEBFORM.FLOW
                START WITH
                    NFRMNO = :1
                    AND VORGNO = :2
                    AND CYEAR = :3
                    AND CYEAR2 = :4
                    AND NRUNNO = :5
                    AND CSTART = '1'
                CONNECT BY
                    NFRMNO = prior NFRMNO
                    AND VORGNO = prior VORGNO
                    AND CYEAR = prior CYEAR
                    AND CYEAR2 = prior CYEAR2
                    AND NRUNNO = prior NRUNNO
                    AND CSTEPNO = PRIOR CSTEPNEXTNO
            ) F
            JOIN AMEC.AEMPLOYEE E ON E.SEMPNO = F.VAPVNO
            JOIN AMEC.PPOSITION P ON P.SPOSCODE = E.SPOSCODE
            JOIN WEBFORM.STEPMST S ON F.CSTEPNO = S.CNO
            ORDER BY F.LV
        `,
            [form.NFRMNO, form.VORGNO, form.CYEAR, form.CYEAR2, form.NRUNNO],
        );
    }

    async getFlowTreeNosql(form: FormDto) {
        const rows = await this.getRepository(FLOW)
            .createQueryBuilder('F')
            .innerJoin(AEmployee, 'E', 'E.SEMPNO = F.VAPVNO')
            .innerJoin(PPOSITION, 'P', 'P.SPOSCODE = E.SPOSCODE')
            .innerJoin(STEPMST, 'S', 'F.CSTEPNO = S.CNO')
            .select([
                'F.CSTEPNO AS CSTEPNO',
                'F.CSTEPNEXTNO AS CSTEPNEXTNO',
                'F.CSTEPST AS CSTEPST',
                'F.CEXTDATA AS CEXTDATA',
                'F.CTYPE AS CTYPE',
                'F.VAPVNO AS VAPVNO',
                'E.SRECMAIL AS SRECMAIL',
                'F.NFRMNO AS NFRMNO',
                'F.VORGNO AS VORGNO',
                'F.CYEAR AS CYEAR',
                'F.CYEAR2 AS CYEAR2',
                'F.NRUNNO AS NRUNNO',
                'E.SNAME AS SNAME',
                'S.VNAME AS VNAME',
                'F.DAPVDATE AS DAPVDATE',
                'F.CAPVTIME AS CAPVTIME',
                'F.VREMARK AS VREMARK',
                'F.VREPNO AS VREPNO',
                'F.VREALAPV AS VREALAPV',
                'F.CSTART AS CSTART',
            ])
            .where('F.NFRMNO = :NFRMNO', { NFRMNO: form.NFRMNO })
            .andWhere('F.VORGNO = :VORGNO', { VORGNO: form.VORGNO })
            .andWhere('F.CYEAR = :CYEAR', { CYEAR: form.CYEAR })
            .andWhere('F.CYEAR2 = :CYEAR2', { CYEAR2: form.CYEAR2 })
            .andWhere('F.NRUNNO = :NRUNNO', { NRUNNO: form.NRUNNO })
            .getRawMany();

        if (rows.length === 0) {
            return [];
        }

        const byStep = new Map<string, any[]>();
        for (const row of rows) {
            const list = byStep.get(row.CSTEPNO) ?? [];
            list.push(row);
            byStep.set(row.CSTEPNO, list);
        }

        const startSteps = Array.from(
            new Set(rows.filter((r) => r.CSTART === '1').map((r) => r.CSTEPNO)),
        );

        const result: any[] = [];
        const visitedSteps = new Set<string>();
        const queue: Array<{ stepNo: string; level: number }> = startSteps.map((stepNo) => ({
            stepNo,
            level: 1,
        }));

        while (queue.length > 0) {
            const { stepNo, level } = queue.shift()!;
            if (!stepNo || visitedSteps.has(stepNo)) continue;
            visitedSteps.add(stepNo);

            const stepRows = byStep.get(stepNo) ?? [];
            const nextSteps = new Set<string>();
            for (const row of stepRows) {
                const { CSTART, ...rest } = row;
                result.push({
                    LEVEL: level,
                    ...rest,
                });
                if (row.CSTEPNEXTNO && !visitedSteps.has(row.CSTEPNEXTNO)) {
                    nextSteps.add(row.CSTEPNEXTNO);
                }
            }
            for (const nextStep of nextSteps) {
                queue.push({ stepNo: nextStep, level: level + 1 });
            }
        }

        return result;
    }

    async getEmpFlowStepReady(form: empnoFormDto) {
        return this.manager
            .getRepository(FLOW)
            .createQueryBuilder('f')
            .where('f.NFRMNO = :nfrmno', { nfrmno: form.NFRMNO })
            .andWhere('f.VORGNO = :vorgno', { vorgno: form.VORGNO })
            .andWhere('f.CYEAR = :cyear', { cyear: form.CYEAR })
            .andWhere('f.CYEAR2 = :cyear2', { cyear2: form.CYEAR2 })
            .andWhere('f.NRUNNO = :nrunno', { nrunno: form.NRUNNO })
            .andWhere('(f.VAPVNO = :vapvno OR f.VREPNO = :vap)', {
                vap: form.EMPNO,
                vapvno: form.EMPNO,
            })
            .andWhere('f.CSTEPST = :step', { step: this.STEP_READY })
            .getMany();
    }

    async checkReturn(form: empnoFormDto) {
        return await this.manager
            .getRepository(FLOW)
            .createQueryBuilder('f')
            .where('f.NFRMNO = :nfrmno', { nfrmno: form.NFRMNO })
            .andWhere('f.VORGNO = :vorgno', { vorgno: form.VORGNO })
            .andWhere('f.CYEAR = :cyear', { cyear: form.CYEAR })
            .andWhere('f.CYEAR2 = :cyear2', { cyear2: form.CYEAR2 })
            .andWhere('f.NRUNNO = :nrunno', { nrunno: form.NRUNNO })
            .andWhere('(f.VAPVNO = :vapvno OR f.VREPNO = :vap)', {
                vap: form.EMPNO,
                vapvno: form.EMPNO,
            })
            .andWhere("f.CSTEPNO = '--'")
            .andWhere('f.CSTEPST = :step', { step: this.STEP_READY })
            .getMany();
    }

    async checkReturnb(dto: empnoFormDto) {
        const flow = await this.getEmpFlowStepReady(dto);
        if (flow.length === 0) {
            return [];
        }
        const cstep = flow[0].CSTEPNEXTNO;
        return await this.manager
            .getRepository(FLOW)
            .createQueryBuilder('f')
            .where('f.NFRMNO = :nfrmno', { nfrmno: dto.NFRMNO })
            .andWhere('f.VORGNO = :vorgno', { vorgno: dto.VORGNO })
            .andWhere('f.CYEAR = :cyear', { cyear: dto.CYEAR })
            .andWhere('f.CYEAR2 = :cyear2', { cyear2: dto.CYEAR2 })
            .andWhere('f.NRUNNO = :nrunno', { nrunno: dto.NRUNNO })
            .andWhere('f.CSTEPNO = :step', { step: cstep })
            .andWhere('VREMOTE IS NOT NULL')
            .getMany();
    }

    private parseApvDate(value: Date | string | null | undefined): Date | null {
        if (!value) return null;
        if (value instanceof Date) return value;
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
        if (match) {
            return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        }
        const parsed = new Date(value);
        return isNaN(parsed.getTime()) ? null : parsed;
    }

    async doactionUpdateFlow(flow: any, params: any, excludeOtherStepsWithTag?: string) {
        // UPDATE APPROVAL STATUS
        const stepNo = flow.CSTEPNO;
        const qb = this.getRepository(FLOW)
            .createQueryBuilder()
            .update(FLOW)
            .set({
                CAPVSTNO: params.whatAction,
                CSTEPST: params.stepAction,
                DAPVDATE: this.parseApvDate(params.DAPVDATE),
                CAPVTIME: params.CAPVTIME,
                VREMARK: params.VREMARK,
                VREMOTE: params.VREMOTE,
                VREALAPV: params.VREALAPV,
            })
            .where('NFRMNO = :NFRMNO', { NFRMNO: params.NFRMNO })
            .andWhere('VORGNO = :VORGNO', { VORGNO: params.VORGNO })
            .andWhere('CYEAR = :CYEAR', { CYEAR: params.CYEAR })
            .andWhere('CYEAR2 = :CYEAR2', { CYEAR2: params.CYEAR2 })
            .andWhere('NRUNNO = :NRUNNO', { NRUNNO: params.NRUNNO })
            .andWhere('CAPVSTNO = :CAPVSTNO', { CAPVSTNO: params.CAPVSTNO });

        if (flow.CAPVTYPE == this.APV_TYPE_SINGLE && flow.CAPPLYALL == this.APPLY_ALL_NONE) {
            qb.andWhere('CSTEPNO = :stepNo', { stepNo });
        } else if (
            flow.CAPVTYPE == this.APV_TYPE_SINGLE &&
            (flow.CAPPLYALL == this.APPLY_ALL_APV ||
                flow.CAPPLYALL == this.APPLY_ALL_REJ ||
                flow.CAPPLYALL == this.APPLY_ALL_BOTH)
        ) {
            qb.andWhere(
                new Brackets((qb2) => {
                    qb2.where('CSTEPNO = :stepNo', { stepNo }).orWhere(
                        '(VAPVNO = :apv1 OR VREPNO = :rep1)',
                        {
                            apv1: params.VREALAPV,
                            rep1: params.VREALAPV,
                        },
                    );
                }),
            );
        } else if (
            flow.CAPVTYPE == this.APV_TYPE_MULTIPLE_CO &&
            flow.CAPPLYALL == this.APPLY_ALL_NONE
        ) {
            qb.andWhere(
                new Brackets((qb2) => {
                    qb2.where('(VAPVNO = :apv1 OR VREPNO = :rep1)', {
                        apv1: params.VREALAPV,
                        rep1: params.VREALAPV,
                    }).andWhere('CSTEPNO = :stepNo', { stepNo });
                }),
            );
        } else if (
            flow.CAPVTYPE == this.APV_TYPE_MULTIPLE_CO &&
            (flow.CAPPLYALL == this.APPLY_ALL_APV || flow.CAPPLYALL == this.APPLY_ALL_BOTH)
        ) {
            qb.andWhere(
                new Brackets((qb2) => {
                    qb2.where('(VAPVNO = :apv1 OR VREPNO = :rep1)', {
                        apv1: params.VREALAPV,
                        rep1: params.VREALAPV,
                    }).orWhere('(CSTEPNO = :stepNo AND (VAPVNO = :apv2 OR VREPNO = :rep2))', {
                        stepNo,
                        apv2: params.VREALAPV,
                        rep2: params.VREALAPV,
                    });
                }),
            );
        }

        if (excludeOtherStepsWithTag) {
            qb.andWhere(
                "(CSTEPNO = :stepNo OR COALESCE(TRIM(CEXTDATA), ' ') <> :excludedStepTag)",
                {
                    stepNo,
                    excludedStepTag: excludeOtherStepsWithTag,
                },
            );
        }

        return qb.execute();
    }

    async updateStepNextStatus(form: FormDto, stepNext: string) {
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNO: stepNext,
                CSTEPST: In([this.STEP_NORMAL, this.STEP_WAIT]),
            },
            {
                CAPVSTNO: this.APV_NONE,
                CSTEPST: this.STEP_READY,
            },
        );
        // const sql =
        //     'update flow set CAPVSTNO = :apvNone, CSTEPST = :stepReady where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO AND CSTEPNO = :stepNext AND CSTEPST in (:stepNormal, :stepWait) ';
        // const params = {
        //     ...form,
        //     apvNone: this.APV_NONE,
        //     stepReady: this.STEP_READY,
        //     stepNext: stepNext,
        //     stepNormal: this.STEP_NORMAL,
        //     stepWait: this.STEP_WAIT,
        // };
        // return await this.execSql(sql, params);
    }

    async getStepNextNo(
        form: FormDto,
        { cextdata, step, start }: { cextdata?: string; step?: string; start?: string },
    ) {
        const where = {
            NFRMNO: form.NFRMNO,
            VORGNO: form.VORGNO,
            CYEAR: form.CYEAR,
            CYEAR2: form.CYEAR2,
            NRUNNO: form.NRUNNO,
        };
        if (start == '1') {
            where['CSTART'] = start;
        } else if (step) {
            where['CSTEPNO'] = step;
        } else if (cextdata) {
            where['CEXTDATA'] = cextdata;
        }
        return await this.getRepository(FLOW).findOne({
            select: {
                CSTEPNEXTNO: true,
            },
            where,
        });
    }

    async checkedStep(form: FormDto, step: string) {
        const stepNextNo = await this.getStepNextNo(form, { step });
        return await this.getRepository(FLOW).find({
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNO: stepNextNo.CSTEPNEXTNO,
                CSTEPST: this.STEP_WAIT,
                CAPVSTNO: this.APV_NONE,
            },
        });
    }

    async updateNextStepWait(form: FormDto, stepNext: string) {
        const stepNextNo = await this.getStepNextNo(form, { step: stepNext });
        if ((await this.checkedStep(form, stepNext)) == null) {
            return;
        }
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNO: stepNextNo.CSTEPNEXTNO,
                CSTEPST: this.STEP_NORMAL,
                CAPVSTNO: this.APV_NONE,
            },
            {
                CAPVSTNO: this.APV_NONE,
                CSTEPST: this.STEP_WAIT,
            },
        );

        // const check = await this.manager.query(
        //     'select * from flow where NFRMNO = :1 AND VORGNO = :2 AND CYEAR = :3 AND CYEAR2 = :4 AND NRUNNO = :5 and CSTEPNO in (select cStepNextNo from flow where NFRMNO = :6 AND VORGNO = :7 AND CYEAR = :8 AND CYEAR2 = :9 AND NRUNNO = :10 and CSTEPNO = :11) and CSTEPST = :12 and CAPVSTNO = :13',
        //     [
        //         form.NFRMNO,
        //         form.VORGNO,
        //         form.CYEAR,
        //         form.CYEAR2,
        //         form.NRUNNO,
        //         form.NFRMNO,
        //         form.VORGNO,
        //         form.CYEAR,
        //         form.CYEAR2,
        //         form.NRUNNO,
        //         stepNext,
        //         this.STEP_NORMAL,
        //         this.APV_NONE,
        //     ],
        // );
        // if (check.length == 0) {
        //     return;
        // }
        // const sql =
        //     'update flow set CAPVSTNO = :apvNone, CSTEPST = :stepWait where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CSTEPNO in (select cStepNextNo from flow where NFRMNO = :frm AND VORGNO = :org AND CYEAR = :y AND CYEAR2 = :y2 AND NRUNNO = :runno and CSTEPNO = :stepNext) and CSTEPST = :stepNormal and CAPVSTNO = :apvNone2';
        // const params = {
        //     ...form,
        //     frm: form.NFRMNO,
        //     org: form.VORGNO,
        //     y: form.CYEAR,
        //     y2: form.CYEAR2,
        //     runno: form.NRUNNO,
        //     apvNone: this.APV_NONE,
        //     apvNone2: this.APV_NONE,
        //     stepWait: this.STEP_WAIT,
        //     stepNormal: this.STEP_NORMAL,
        //     stepNext: stepNext,
        // };
        // return await this.execSql(sql, params);
    }

    async updateSingleStep(form: FormDto) {
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CAPVSTNO: this.APV_NONE,
                CSTEPST: In([this.STEP_NORMAL, this.STEP_WAIT, this.STEP_READY]),
            },
            { CAPVSTNO: this.APV_REJECT, CSTEPST: this.STEP_SKIP },
        );

        // const sql =
        //     'update flow set CAPVSTNO = :apvReject, CSTEPST = :stepSkip where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CAPVSTNO = :apvNone and CSTEPST in (:stepNormal, :stepWait, :stepReady)';
        // const params = {
        //     ...form,
        //     apvReject: this.APV_REJECT,
        //     stepSkip: this.STEP_SKIP,
        //     apvNone: this.APV_NONE,
        //     stepNormal: this.STEP_NORMAL,
        //     stepWait: this.STEP_WAIT,
        //     stepReady: this.STEP_READY,
        // };
        // return await this.execSql(sql, params);
    }

    async updateStepWaitToNormal(form: FormDto) {
        const stepWait = this.getFlow({ ...form, CSTEPST: this.STEP_WAIT });
        if ((await stepWait).length == 0) {
            return;
        }
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPST: this.STEP_WAIT,
            },
            {
                CSTEPST: this.STEP_NORMAL,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        //    const stepWait = this.getFlow(
        //     { ...form, CSTEPST: this.STEP_WAIT },
        // );
        // if ((await stepWait).length == 0) {
        //     return;
        // }
        // const sql =
        //     "update flow set CSTEPST = :stepNormal, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CSTEPST = :stepWait ";
        // const params = {
        //     ...form,
        //     stepNormal: this.STEP_NORMAL,
        //     apvNone: this.APV_NONE,
        //     stepWait: this.STEP_WAIT,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Wait To Step Normal',
        // );
    }

    async updateStepReadyToWait(form: FormDto) {
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPST: this.STEP_READY,
            },
            {
                CSTEPST: this.STEP_WAIT,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        // const sql =
        //     "update flow set CSTEPST = :stepWait, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CSTEPST = :stepReady ";
        // const params = {
        //     ...form,
        //     stepWait: this.STEP_WAIT,
        //     apvNone: this.APV_NONE,
        //     stepReady: this.STEP_READY,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Ready To Step Wait',
        // );
    }

    async updateStepReqToReady(form: FormDto) {
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTART: '1',
            },
            {
                CSTEPST: this.STEP_READY,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        // const sql =
        //     "update flow set CSTEPST = :stepReady, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and cStart = '1' ";
        // const params = {
        //     ...form,
        //     stepReady: this.STEP_READY,
        //     apvNone: this.APV_NONE,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Request To Step Ready',
        // );
    }

    async updateAllStepToNormal(form: FormDto) {
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTART: Not('1'),
            },
            {
                CSTEPST: this.STEP_NORMAL,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        // const sql =
        //     "update flow set CSTEPST = :stepNormal, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and cStart <> '1' ";
        // const params = {
        //     ...form,
        //     stepNormal: this.STEP_NORMAL,
        //     apvNone: this.APV_NONE,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update All Step To Step Normal',
        // );
    }

    async updateStepReqNextToWait(form: FormDto) {
        const stepno = await this.getStepNextNo(form, { start: '1' });
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNO: stepno.CSTEPNEXTNO,
            },
            {
                CSTEPST: this.STEP_WAIT,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );

        // const sql =
        //     "update flow set CSTEPST = :stepWait, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CSTEPNO = (select CSTEPNEXTNO from flow where NFRMNO = :frm AND VORGNO = :org AND CYEAR = :y AND CYEAR2 = :y2 AND NRUNNO = :runno and CSTART = '1')";
        // const params = {
        //     ...form,
        //     frm: form.NFRMNO,
        //     org: form.VORGNO,
        //     y: form.CYEAR,
        //     y2: form.CYEAR2,
        //     runno: form.NRUNNO,
        //     stepWait: this.STEP_WAIT,
        //     apvNone: this.APV_NONE,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Request Next To Step Wait',
        // );
    }

    async getStepNoWait(form: FormDto) {
        return await this.getRepository(FLOW).findOne({
            select: {
                CSTEPNO: true,
            },
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPST: this.STEP_WAIT,
            },
        });
    }

    async updateStepReqToReadyB(form: FormDto) {
        const stepno = await this.getStepNoWait(form);
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNEXTNO: stepno.CSTEPNO,
            },
            {
                CSTEPST: this.STEP_READY,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        // const sql =
        //     "update flow set CSTEPST = :stepReady, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and cstepnextno in (select cstepno from flow where NFRMNO = :frm AND VORGNO = :org AND CYEAR = :y AND CYEAR2 = :y2 AND NRUNNO = :runno and cstepst = :stepWait)";
        // const params = {
        //     ...form,
        //     frm: form.NFRMNO,
        //     org: form.VORGNO,
        //     y: form.CYEAR,
        //     y2: form.CYEAR2,
        //     runno: form.NRUNNO,
        //     stepReady: this.STEP_READY,
        //     apvNone: this.APV_NONE,
        //     stepWait: this.STEP_WAIT,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Request To Step Ready(Returnb)',
        // );
    }

    async updateStepNextExeToNormal(form: FormDto, cextdata: string) {
        const sql = `
            UPDATE WEBFORM.FLOW f
            SET f.CSTEPST = :stepNormal, f.VREALAPV = '', f.CAPVSTNO = :apvNone, f.DAPVDATE = '', f.CAPVTIME = ''
            WHERE (f.NFRMNO, f.VORGNO, f.CYEAR, f.CYEAR2, f.NRUNNO, f.CSTEPNO, f.CEXTDATA)
            IN (
                SELECT NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, CSTEPNO, CEXTDATA
                FROM WEBFORM.FLOW
                START WITH
                    CEXTDATA = :cextdata AND NFRMNO = :NFRMNO
                    AND VORGNO = :VORGNO AND CYEAR = :CYEAR
                    AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO
                CONNECT BY
                    NFRMNO = PRIOR NFRMNO
                    AND VORGNO = PRIOR VORGNO
                    AND CYEAR = PRIOR CYEAR
                    AND CYEAR2 = PRIOR CYEAR2
                    AND NRUNNO = PRIOR NRUNNO
                    AND CSTEPNO = PRIOR CSTEPNEXTNO
            )`;
        const params = {
            ...form,
            cextdata: cextdata,
            stepNormal: this.STEP_NORMAL,
            apvNone: this.APV_NONE,
        };

        return await this.execSql(sql, params);
    }

    async updateStepNextExeToNormalNosql(form: FormDto, cextdata: string) {
        const rows = await this.getRepository(FLOW).find({
            select: {
                CSTEPNO: true,
                CSTEPNEXTNO: true,
                CEXTDATA: true,
            },
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            },
        });

        const byStep = new Map<string, FLOW[]>();
        for (const row of rows) {
            const list = byStep.get(row.CSTEPNO) ?? [];
            list.push(row);
            byStep.set(row.CSTEPNO, list);
        }

        const queue = Array.from(
            new Set(rows.filter((r) => r.CEXTDATA === cextdata).map((r) => r.CSTEPNO)),
        );
        const visitedSteps = new Set<string>();

        while (queue.length > 0) {
            const stepNo = queue.shift()!;
            if (!stepNo || visitedSteps.has(stepNo)) continue;
            visitedSteps.add(stepNo);

            for (const row of byStep.get(stepNo) ?? []) {
                if (row.CSTEPNEXTNO && !visitedSteps.has(row.CSTEPNEXTNO)) {
                    queue.push(row.CSTEPNEXTNO);
                }
            }
        }

        if (visitedSteps.size === 0) {
            return;
        }

        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNO: In(Array.from(visitedSteps)),
            },
            {
                CSTEPST: this.STEP_NORMAL,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
    }

    async updateStepExeToReady(form: FormDto, cextdata: string) {
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CEXTDATA: cextdata,
            },
            {
                CSTEPST: this.STEP_READY,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        // const sql =
        //     "update flow set CSTEPST = :stepReady, VREALAPV = '' , CAPVSTNO = :apvNone, DAPVDATE = '' , CAPVTIME = '' where NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CEXTDATA = :cextdata";

        // const params = {
        //     ...form,
        //     cextdata: cextdata,
        //     stepReady: this.STEP_READY,
        //     apvNone: this.APV_NONE,
        // };

        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Exedata To Step Ready(ReturnE)',
        // );
    }

    async updateStepNextExeToWait(form: FormDto, cextdata: string) {
        const stepno = await this.getStepNextNo(form, { cextdata });
        return await this.getRepository(FLOW).update(
            {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
                CSTEPNO: stepno.CSTEPNEXTNO,
            },
            {
                CSTEPST: this.STEP_WAIT,
                VREALAPV: '',
                CAPVSTNO: this.APV_NONE,
                DAPVDATE: null,
                CAPVTIME: '',
            },
        );
        // const sql =
        //     "UPDATE FLOW f SET f.CSTEPST = :stepWait, f.VREALAPV = '', f.CAPVSTNO = :apvNone, f.DAPVDATE = '', f.CAPVTIME = '' WHERE NFRMNO = :NFRMNO AND VORGNO = :VORGNO AND CYEAR = :CYEAR AND CYEAR2 = :CYEAR2 AND NRUNNO = :NRUNNO and CSTEPNO = (select CSTEPNEXTNO from flow where NFRMNO = :frm AND VORGNO = :org AND CYEAR = :y AND CYEAR2 = :y2 AND NRUNNO = :runno and CEXTDATA = :cextdata)";
        // const params = {
        //     ...form,
        //     frm: form.NFRMNO,
        //     org: form.VORGNO,
        //     y: form.CYEAR,
        //     y2: form.CYEAR2,
        //     runno: form.NRUNNO,
        //     cextdata: cextdata,
        //     stepWait: this.STEP_WAIT,
        //     apvNone: this.APV_NONE,
        // };
        // return await this.execSql(
        //     sql,
        //     params,
        //     'Update Step Next Exe To Step Wait',
        // );
    }

    async getNameReq(form: FormDto) {
        return await this.getRepository(FORM)
            .createQueryBuilder('f')
            .innerJoin(AMECUSERALL, 'a', 'a.SEMPNO = f.VREQNO')
            .select(['a.SNAME AS SNAME', 'a.SRECMAIL AS SRECMAIL'])
            .where('f.NFRMNO = :NFRMNO', { NFRMNO: form.NFRMNO })
            .andWhere('f.VORGNO = :VORGNO', { VORGNO: form.VORGNO })
            .andWhere('f.CYEAR = :CYEAR', { CYEAR: form.CYEAR })
            .andWhere('f.CYEAR2 = :CYEAR2', { CYEAR2: form.CYEAR2 })
            .andWhere('f.NRUNNO = :NRUNNO', { NRUNNO: form.NRUNNO })
            .getRawMany();
    }

    async getEmailApvNext(form: FormDto, stepNo?: string) {
        const where: Record<string, any> = {
            NFRMNO: form.NFRMNO,
            VORGNO: form.VORGNO,
            CYEAR: form.CYEAR,
            CYEAR2: form.CYEAR2,
            NRUNNO: form.NRUNNO,
        };
        if (stepNo) {
            where.CSTEPNO = stepNo;
        } else {
            where.CSTEPST = this.STEP_READY;
        }

        const readyFlows = await this.getRepository(FLOW).find({
            select: {
                VAPVNO: true,
                VREPNO: true,
            },
            where,
        });

        const empNos = Array.from(
            new Set(
                readyFlows
                    .flatMap((f) => [f.VAPVNO, f.VREPNO])
                    .filter((empNo): empNo is string => Boolean(empNo)),
            ),
        );

        if (empNos.length === 0) {
            return [];
        }

        return await this.getRepository(EMAILACK)
            .createQueryBuilder('e')
            .select('DISTINCT e.VEMAIL', 'VEMAIL')
            .where('e.NFRMNO = :NFRMNO', { NFRMNO: form.NFRMNO })
            .andWhere('e.VORGNO = :VORGNO', { VORGNO: form.VORGNO })
            .andWhere('e.CYEAR = :CYEAR', { CYEAR: form.CYEAR })
            .andWhere('e.VEMPNO IN (:...empNos)', { empNos })
            .andWhere('e.CSTNO = :cstno', { cstno: '1' })
            .getRawMany();
    }

    async execSql(sql: string, params: any) {
        return await this.manager.query(sql, params);
    }
}
