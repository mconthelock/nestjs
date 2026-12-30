import { now } from 'src/common/utils/dayjs.utils';
import { doactionFlowDto } from './dto/doaction-flow.dto';
import { FlowService } from './flow.service';
import { FormDto } from '../form/dto/form.dto';
import { FlowRepository } from './flow.repository';
import { RepService } from '../rep/rep.service';
import { MailService } from 'src/common/services/mail/mail.service';
import { FormmstService } from '../formmst/formmst.service';
import { FormService } from '../form/form.service';
import { UsersService } from 'src/amec/users/users.service';
import { Injectable, Inject, Optional } from '@nestjs/common';
import { PERFORMANCE_LOGGER } from 'src/common/logger/performance-logger.provider';
import { Logger } from 'winston';
import { transactionContext } from 'src/common/interceptors/transaction-context';
import { IsDevGatesService } from '../isform/is-dev/is-dev-gates.service';
import { PurPrFlowHookService } from 'src/pursys/purchase-requisitions/pur-pr-flow-hook.service';
import { PurVusrFlowHookService } from 'src/pursys/vendor-users/pur-vusr-flow-hook.service';

@Injectable()
export class DoactionFlowService extends FlowService {
    constructor(
        protected readonly repService: RepService,
        protected readonly repo: FlowRepository,
        private readonly usersService: UsersService,
        private readonly formmstService: FormmstService,
        private readonly mailService: MailService,
        private readonly formService: FormService,
        @Inject(PERFORMANCE_LOGGER) private readonly perfLogger: Logger,
        @Optional()
        private readonly isDevGatesService?: IsDevGatesService,
        @Optional()
        private readonly purPrFlowHookService?: PurPrFlowHookService,
        @Optional()
        private readonly purVusrFlowHookService?: PurVusrFlowHookService,
    ) {
        super(repService, repo);
    }
    //------------------------------ Do action Start ------------------------------
    async doAction(
        dto: doactionFlowDto,
        ip: string,
        options: { holdUntilStepDone?: boolean; excludeOtherStepsWithTag?: string } = {},
    ): Promise<{
        status: boolean;
        message: string;
    }> {
        let whatAction: string, stepAction: string, params: any, updateFlow: boolean;
        let mailStepNo: string | null = null;
        try {
            const { NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ACTION, EMPNO, REMARK = '' } = dto;
            const form = {
                NFRMNO: NFRMNO,
                VORGNO: VORGNO,
                CYEAR: CYEAR,
                CYEAR2: CYEAR2,
                NRUNNO: NRUNNO,
            };
            // CHECK USER INFO
            const userInfo = await this.usersService.findEmp(dto.EMPNO);

            if (!userInfo) {
                throw new Error('User not found');
            }
            // CHECK STEP STATUS
            const checkStep = await this.repo.getEmpFlowStepReady(dto);

            if (checkStep.length === 0) {
                throw new Error('Ready step not found!');
            }
            const flow = checkStep[0];
            params = {
                ...form,
                DAPVDATE: now(),
                CAPVTIME: now('HH:mm:ss'),
                VREMARK: REMARK,
                VREMOTE: ip,
                VREALAPV: EMPNO,
                CAPVSTNO: this.APV_NONE,
            };

            //UPDATE ALL STEP
            switch (ACTION) {
                case 'approve':
                    whatAction = this.APV_APPROVE;
                    stepAction = this.STEP_APPROVE;
                    await this.repo.doactionUpdateFlow(
                        flow,
                        {
                            ...params,
                            whatAction,
                            stepAction,
                        },
                        options.excludeOtherStepsWithTag,
                    );
                    const checkNextStep = await this.repo.getFlow({
                        ...form,
                        CAPVSTNO: this.APV_NONE,
                        CSTEPNO: flow.CSTEPNO,
                    });
                    const updateNextStep = checkNextStep.length == 0 ? true : false;
                    if (updateNextStep) {
                        const stepNext:
                            | ''
                            | {
                                  stepno: string;
                                  stepNextNo: string;
                              } = await this.getStepNext(form);
                        if (!stepNext) break;
                        //UPDATE STEP NEXT STATUS
                        await this.repo.updateStepNextStatus(form, stepNext.stepno);
                        //UPDATE NEXT NEXT STEP (WAIT)
                        if (stepNext.stepNextNo != '00') {
                            await this.repo.updateNextStepWait(form, stepNext.stepno);
                        }
                        mailStepNo = stepNext.stepno;
                    }
                    break;
                case 'reject':
                    whatAction = this.APV_REJECT;
                    stepAction = this.STEP_REJECT;
                    await this.repo.doactionUpdateFlow(flow, {
                        ...params,
                        whatAction,
                        stepAction,
                    });
                    //Check for updating flow status
                    if (flow.CAPVTYPE == this.APV_TYPE_MULTIPLE_CO) {
                        const checkUpdate = await this.repo.getFlow({
                            ...form,
                            CAPVSTNO: [this.APV_NONE, this.APV_APPROVE],
                            CSTEPNO: flow.CSTEPNO,
                        });
                        updateFlow = checkUpdate.length == 0 ? true : false;
                    } else {
                        updateFlow = true;
                    }
                    if (options.holdUntilStepDone && !updateFlow) {
                        // Co-approvers of this step are still pending; do not open the next step yet.
                        const pending = await this.repo.getFlow({
                            ...form,
                            CAPVSTNO: this.APV_NONE,
                            CSTEPNO: flow.CSTEPNO,
                        });
                        if (pending.length > 0) break;
                    }
                    const stepNext:
                        | ''
                        | {
                              stepno: string;
                              stepNextNo: string;
                          } = await this.getStepNext(form);
                    if (!stepNext) break;
                    //Start updating flow status
                    if (updateFlow) {
                        //UPDATE SINGLE STEP
                        await this.repo.updateSingleStep(form);
                    } else {
                        //UPDATE STEP NEXT STATUS
                        await this.repo.updateStepNextStatus(form, stepNext.stepno);
                        //UPDATE NEXT NEXT STEP (WAIT)
                        if (stepNext.stepNextNo != '00') {
                            await this.repo.updateNextStepWait(form, stepNext.stepno);
                        }
                    }
                    break;
                case 'return':
                    whatAction = this.APV_NONE;
                    stepAction = this.STEP_READY;
                    await this.repo.doactionUpdateFlow(flow, {
                        ...params,
                        whatAction,
                        stepAction,
                    });
                    await this.repo.updateStepWaitToNormal(form);
                    await this.repo.updateStepReadyToWait(form);
                    await this.repo.updateStepReqToReady(form);
                    break;
                case 'returnp':
                    whatAction = this.APV_NONE;
                    stepAction = this.STEP_READY;
                    await this.repo.doactionUpdateFlow(flow, {
                        ...params,
                        whatAction,
                        stepAction,
                    });
                    await this.repo.updateAllStepToNormal(form);
                    await this.repo.updateStepReqToReady(form);
                    await this.repo.updateStepReqNextToWait(form);
                    break;
                case 'returnb':
                    whatAction = this.APV_NONE;
                    stepAction = this.STEP_READY;
                    await this.repo.doactionUpdateFlow(flow, {
                        ...params,
                        whatAction,
                        stepAction,
                    });
                    await this.repo.updateStepWaitToNormal(form);
                    await this.repo.updateStepReadyToWait(form);
                    await this.repo.updateStepReqToReadyB(form);
                    break;
                case 'returnE':
                    if (!dto.CEXTDATA) {
                        throw new Error('CEXTDATA is required for returnE action');
                    }
                    whatAction = this.APV_NONE;
                    stepAction = this.STEP_READY;
                    await this.repo.doactionUpdateFlow(flow, {
                        ...params,
                        whatAction,
                        stepAction,
                    });
                    await this.updateStepNextExeToNormal(form, dto.CEXTDATA); // step ต่อจาก exe ทั้งหมดเป็น 1
                    await this.repo.updateStepExeToReady(form, dto.CEXTDATA); // step ที่ exe เป็น 3
                    await this.repo.updateStepNextExeToWait(form, dto.CEXTDATA); // step ต่อจาก exe เป็น 2
                    break;
                default:
                    throw new Error('Invalid action!');
            }

            await this.updateFromStatus(form);
            if (this.purPrFlowHookService) {
                await this.purPrFlowHookService.onFlowAction({
                    form: {
                        NFRMNO: Number(form.NFRMNO),
                        VORGNO: String(form.VORGNO ?? '').trim(),
                        CYEAR: String(form.CYEAR ?? '').trim(),
                        CYEAR2: String(form.CYEAR2 ?? '').trim(),
                        NRUNNO: Number(form.NRUNNO),
                    },
                    action: ACTION,
                    actorEmpno: EMPNO,
                    remark: REMARK,
                });
            }
            if (this.purVusrFlowHookService) {
                await this.purVusrFlowHookService.onFlowAction({
                    form: {
                        NFRMNO: Number(form.NFRMNO),
                        VORGNO: String(form.VORGNO ?? '').trim(),
                        CYEAR: String(form.CYEAR ?? '').trim(),
                        CYEAR2: String(form.CYEAR2 ?? '').trim(),
                        NRUNNO: Number(form.NRUNNO),
                    },
                    action: ACTION,
                    actorEmpno: EMPNO,
                    remark: REMARK,
                });
            }
            if (mailStepNo) {
                const targetStepNo = mailStepNo;
                transactionContext.exit(() => {
                    setImmediate(() => {
                        this.sendMailToApprover(form, targetStepNo).catch((err) => {
                            this.perfLogger.error('Send mail to approver error', {
                                error: err instanceof Error ? err.message : err,
                            });
                        });
                    });
                });
            }
            this.perfLogger.info('Performance Log', { test: 'test' });
            return {
                status: true,
                message: 'Do action success!',
            };
        } catch (error) {
            throw new Error('Do action Error: ' + error.message);
        }
    }

    async execSql(
        sql: string,
        params: any,
        message?: string,
    ): Promise<{ status: boolean; result?: any; message: string }> {
        const msg = message || 'Update Flow ';
        try {
            const res = await this.repo.execSql(sql, params);
            if (!res) {
                throw new Error(', No rows updated');
            } else {
                return { status: true, result: res, message: msg + 'success' };
            }
        } catch (error) {
            throw new Error(msg + error.message);
        }
    }

    async getStepNext(form: FormDto) {
        const flowTree = (await this.getFlowTree(form)) ?? [];
        for (const step of flowTree) {
            if (step.CSTEPST == this.STEP_WAIT || step.CSTEPST == this.STEP_NORMAL) {
                return { stepno: step.CSTEPNO, stepNextNo: step.CSTEPNEXTNO };
            }
        }
        return '';
    }

    async updateFromStatus(form: FormDto) {
        let flowStatus: string = '';
        //FIND UNFINISH STEP
        // เมื่อ approve เสร็จทั้งหมด จะตรวจสอบว่า reject หรือไม่
        if (!(await this.checkUnfinishedFlow(form))) {
            //FIND REJECT STEP
            const reject = await this.getFlow({
                distinct: true,
                fields: ['CSTEPNO', 'VAPVNO', 'CAPVTYPE'],
                ...form,
                CAPVSTNO: this.APV_REJECT,
            });
            // ถ้าไม่มี reject step แสดงว่า flow ถูก approve ทั้งหมด
            if (reject.length == 0) {
                flowStatus = this.FLOW_APPROVE;
            }
            // ถ้ามี reject step ให้ตรวจสอบว่าเป็น single approve หรือไม่
            else {
                for (const step of reject) {
                    if (step.CAPVTYPE == this.APV_TYPE_SINGLE) {
                        flowStatus = this.FLOW_REJECT;
                        break;
                    } else {
                        // ถ้าไม่ใช่ single approve ให้ตรวจสอบว่า step นี้ถูก approve หรือไม่
                        const stepApv = await this.getFlow({
                            distinct: true,
                            fields: ['CSTEPNO'],
                            ...form,
                            CSTEPNO: step.CSTEPNO,
                            CAPVSTNO: this.APV_APPROVE,
                        });
                        // ถ้า step นี้ถูก approve แล้ว ให้ถือว่า flow ถูก reject
                        if (stepApv.length > 0) {
                            flowStatus = this.FLOW_REJECT;
                            break;
                        }
                        // ถ้า step นี้ยังไม่ถูก approve ให้ถือว่า flow ถูก approve
                        else {
                            flowStatus = this.FLOW_APPROVE;
                        }
                    }
                }
            }
            // // UPDATE FLOW STATUS
            // await this.formService.updateForm({
            //     condition: form,
            //     CST: flowStatus,
            // });
        } else {
            //* 2026-11-04 update form status เมื่อ form status = 0 (underprepair)
            //check form status = 0 underprepair
            const formDetail = await this.formService.getCst(form);
            if (formDetail && formDetail.CST == '0') {
                flowStatus = this.FLOW_RUNNING;
            }
        }
        if (flowStatus != '') {
            // UPDATE FLOW STATUS
            await this.formService.updateForm({
                condition: form,
                CST: flowStatus,
            });
            if (flowStatus === this.FLOW_APPROVE && this.isDevGatesService) {
                try {
                    await this.isDevGatesService.syncCompletionByGateForm({
                        NFRMNO: Number(form.NFRMNO),
                        VORGNO: String(form.VORGNO ?? '').trim(),
                        CYEAR: String(form.CYEAR ?? '').trim(),
                        CYEAR2: String(form.CYEAR2 ?? '').trim(),
                        NRUNNO: Number(form.NRUNNO),
                    });
                } catch (err) {
                    this.perfLogger.error('Sync IS-DEV completion gates error', {
                        form,
                        error: err instanceof Error ? err.message : err,
                    });
                }
            }
        }
    }

    async checkUnfinishedFlow(form: FormDto): Promise<boolean> {
        const res = await this.getFlow({
            ...form,
            CAPVSTNO: this.APV_NONE,
        });
        return res.length > 0;
    }

    async sendMailToApprover(form: FormDto, stepNo?: string) {
        const res = await this.getNameReq(form);
        if (res.result.length > 0) {
            const req = res.result[0];
            const frmmst = await this.formmstService.getFormmst({
                NNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
            });
            if (!frmmst || frmmst.length === 0) return;
            const formNumber = await this.formService.getFormno(form);
            const subject = `E-Form ${formNumber} from ${req.SNAME}`;
            const listApv = await this.getEmailApvNext(form, stepNo);
            let html = `Please approve/reject ${frmmst[0].VNAME} From:${req.SNAME}<br/>`;
            html += '1. Get into http://webflow/form<br/>';
            html += "2. select 'Electronic forms'<br/>";
            html += "3. select 'Waiting for approval'<br/>";
            if (listApv.result.length > 0) {
                for (const list of listApv.result) {
                    this.mailService.sendMail({
                        from: 'webflow_admin@MitsubishiElevatorAsia.co.th',
                        to: list.VEMAIL,
                        // to: process.env.MAIL_ADMIN,
                        subject,
                        html,
                    });
                }
            }
        }
    }

    async getNameReq(form: FormDto) {
        const result = await this.repo.getNameReq(form);
        return {
            status: true,
            result,
            message: 'Get Name Req success',
        };
    }

    async getEmailApvNext(form: FormDto, stepNo?: string) {
        const result = await this.repo.getEmailApvNext(form, stepNo);
        return {
            status: true,
            result,
            message: 'Get Email Apv Next success',
        };
    }
    //------------------------------- Do action End ---------------------------------
}
