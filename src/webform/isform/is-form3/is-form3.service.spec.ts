import { BadRequestException } from '@nestjs/common';
import { IsForm3Service } from './is-form3.service';

describe('IsForm3Service', () => {
    const mockMst = {
        NNO: 3,
        VORGNO: '050601',
        CYEAR: '26',
        VANAME: 'IS-FORM3',
        CSTATUS: '1',
        VFORMPAGE: 'http://localhost/form/isform/FORM-3/form/main',
    };

    const mockForm1Key = {
        REF_NFRMNO: 1,
        REF_VORGNO: '050601',
        REF_CYEAR: '26',
        REF_CYEAR2: '2026',
        REF_NRUNNO: 10,
    };

    function createService(overrides: Record<string, any> = {}) {
        const reqRepo = {
            createQueryBuilder: jest.fn().mockReturnValue({
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                addOrderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([]),
            }),
        };
        const form1Repo = {
            findOne: jest.fn().mockResolvedValue({
                NFRMNO: 1,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 10,
                TITLE: 'Annual Project',
            }),
        };
        const devRepo = {
            find: jest.fn().mockResolvedValue([
                {
                    DEV_SEQ: 1,
                    DEV_PIC: '12345',
                    DEV_TITLE: 'Backend API',
                    DEV_PLANTIME: 16,
                    DEV_PLANSTART: new Date('2026-06-01'),
                    DEV_PLANEND: new Date('2026-06-05'),
                },
                {
                    DEV_SEQ: 2,
                    DEV_PIC: '67890',
                    DEV_TITLE: 'Frontend UI',
                    DEV_PLANTIME: 8,
                    DEV_PLANSTART: new Date('2026-06-02'),
                    DEV_PLANEND: new Date('2026-06-04'),
                },
            ]),
        };
        const formmstRepo = {
            findOne: jest.fn().mockResolvedValue(mockMst),
        };
        const repo = {
            findByRefForm1AndDevSeq: jest.fn().mockResolvedValue([]),
            saveRequest: jest.fn().mockImplementation(async (d) => d),
            findRequestOne: jest.fn().mockResolvedValue({
                NFRMNO: 3,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 1,
                DEV_PIC: '12345',
                APPROVER_EMPNO: '99999',
                STATUS: 0,
            }),
            deleteSchedules: jest.fn().mockResolvedValue({ affected: 0 }),
            saveSchedules: jest.fn().mockImplementation(async (items) => items),
        };
        let runSeq = 1;
        const formCreateService = {
            create: jest.fn().mockImplementation(async (dto) => ({
                status: true,
                data: {
                    NFRMNO: dto.NFRMNO,
                    VORGNO: dto.VORGNO,
                    CYEAR: dto.CYEAR,
                    CYEAR2: '2026',
                    NRUNNO: runSeq++,
                },
            })),
        };
        const formService = {
            getFormno: jest
                .fn()
                .mockImplementation(async (k) => `FORM-${k.NFRMNO}-${k.CYEAR2}-${k.NRUNNO}`),
        };
        const flowService = {
            updateFlow: jest.fn().mockResolvedValue({ affected: 1 }),
        };
        const doactionFlowService = {
            doAction: jest.fn().mockResolvedValue({ status: true }),
        };
        const formLinkService = {
            create: jest.fn().mockResolvedValue({ status: true }),
        };

        const deps = {
            reqRepo,
            form1Repo,
            devRepo,
            formmstRepo,
            repo,
            formCreateService,
            formService,
            flowService,
            doactionFlowService,
            formLinkService,
            ...overrides,
        };

        const service = new IsForm3Service(
            deps.reqRepo as any,
            deps.form1Repo as any,
            deps.devRepo as any,
            deps.formmstRepo as any,
            deps.repo as any,
            deps.formCreateService as any,
            deps.formService as any,
            deps.flowService as any,
            deps.doactionFlowService as any,
            deps.formLinkService as any,
        );

        return { service, deps };
    }

    it('autoCreateFromForm1 creates one draft IS-FORM3 per assigned developer using DEV_PIC', async () => {
        const { service, deps } = createService();

        const res = await service.autoCreateFromForm1(
            { ...mockForm1Key, APPROVER_EMPNO: '99999', CREATED_BY: '99999' },
            '127.0.0.1',
        );

        expect(res.status).toBe(true);
        expect(res.createdCount).toBe(2);
        expect(res.skippedCount).toBe(0);

        expect(deps.formCreateService.create).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                NFRMNO: 3,
                REQBY: '12345',
                INPUTBY: '12345',
                DRAFT: '0',
            }),
            '127.0.0.1',
        );
        expect(deps.formCreateService.create).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                NFRMNO: 3,
                REQBY: '67890',
                INPUTBY: '67890',
                DRAFT: '0',
            }),
            '127.0.0.1',
        );
        expect(deps.repo.saveRequest).toHaveBeenCalledTimes(2);
        expect(deps.formLinkService.create).toHaveBeenCalledTimes(2);
    });

    it('autoCreateFromForm1 is idempotent when an active IS-FORM3 already exists for DEV_SEQ', async () => {
        const { service, deps } = createService();
        deps.repo.findByRefForm1AndDevSeq.mockResolvedValueOnce([
            {
                NFRMNO: 3,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 99,
                form: { CST: '0' },
            },
        ]);

        const res = await service.autoCreateFromForm1(mockForm1Key, '127.0.0.1');

        expect(res.createdCount).toBe(1);
        expect(res.skippedCount).toBe(1);
        expect(deps.formCreateService.create).toHaveBeenCalledTimes(1);
    });

    it('update calculates date range and total hours, and stays draft when DRAFT="0"', async () => {
        const { service, deps } = createService();

        await service.update('127.0.0.1', {
            NFRMNO: 3,
            VORGNO: '050601',
            CYEAR: '26',
            CYEAR2: '2026',
            NRUNNO: 1,
            EMPNO: '99999',
            DRAFT: '0',
            schedules: [
                {
                    START_DATE: '2026-06-01',
                    END_DATE: '2026-06-03',
                    TASK_DETAIL: 'Design & API',
                    PLAN_HOURS: 12,
                },
                {
                    START_DATE: '2026-06-04',
                    END_DATE: '2026-06-05',
                    TASK_DETAIL: 'Testing',
                    PLAN_HOURS: 4.5,
                },
            ],
        });

        expect(deps.repo.deleteSchedules).toHaveBeenCalledTimes(1);
        expect(deps.repo.saveSchedules).toHaveBeenCalledWith(
            expect.arrayContaining([
                expect.objectContaining({ SEQ_NO: 1, PLAN_HOURS: 12 }),
                expect.objectContaining({ SEQ_NO: 2, PLAN_HOURS: 4.5 }),
            ]),
        );
        expect(deps.repo.saveRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                TOTAL_PLAN_HOURS: 16.5,
                STATUS: 0,
            }),
        );
        expect(deps.doactionFlowService.doAction).not.toHaveBeenCalled();
    });

    it('update submits to approval flow when DRAFT is omitted', async () => {
        const { service, deps } = createService();

        await service.update('127.0.0.1', {
            NFRMNO: 3,
            VORGNO: '050601',
            CYEAR: '26',
            CYEAR2: '2026',
            NRUNNO: 1,
            EMPNO: '99999',
            schedules: [
                {
                    START_DATE: '2026-06-01',
                    END_DATE: '2026-06-03',
                    TASK_DETAIL: 'Implementation',
                    PLAN_HOURS: 16,
                },
            ],
        });

        expect(deps.repo.saveRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                TOTAL_PLAN_HOURS: 16,
                STATUS: 1,
            }),
        );
        expect(deps.doactionFlowService.doAction).toHaveBeenCalledWith(
            expect.objectContaining({
                ACTION: 'approve',
                EMPNO: '99999',
            }),
            '127.0.0.1',
        );
    });

    it('update rejects schedule item when END_DATE is before START_DATE', async () => {
        const { service } = createService();

        await expect(
            service.update('127.0.0.1', {
                NFRMNO: 3,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 1,
                DRAFT: '0',
                schedules: [
                    {
                        START_DATE: '2026-06-10',
                        END_DATE: '2026-06-05',
                        TASK_DETAIL: 'Invalid range',
                        PLAN_HOURS: 4,
                    },
                ],
            }),
        ).rejects.toThrow(BadRequestException);
    });
});
