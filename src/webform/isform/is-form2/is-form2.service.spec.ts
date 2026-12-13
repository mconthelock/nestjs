import { BadRequestException } from '@nestjs/common';
import { IsForm2Service } from './is-form2.service';

describe('IsForm2Service', () => {
    const mockMst = {
        NNO: 2,
        VORGNO: '050601',
        CYEAR: '26',
        VANAME: 'IS-FORM2',
        CSTATUS: '1',
        VFORMPAGE: 'http://localhost/form/isform/FORM-2/form/main',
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
                REQ_PIC: '11111',
                TITLE: 'Annual Project',
            }),
        };
        const devRepo = {
            find: jest.fn().mockResolvedValue([{ DEV_SEQ: 1, DEV_PIC: '22222' }]),
        };
        const formmstRepo = {
            findOne: jest.fn().mockResolvedValue(mockMst),
        };
        const fileRepo = {
            find: jest.fn().mockResolvedValue([]),
        };
        const repo = {
            findByRefForm1: jest.fn().mockResolvedValue([]),
            saveRequest: jest.fn().mockImplementation(async (d) => d),
            findRequestOne: jest.fn().mockResolvedValue({
                NFRMNO: 2,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 1,
                ...mockForm1Key,
                SCOPE_IN: 'Build report',
                INPUT_SPEC: 'Oracle table',
                PROCESS_SPEC: 'Aggregate monthly',
                OUTPUT_SPEC: 'Excel export',
                ACCEPTANCE_CRITERIA: 'Matches finance totals',
                CHK_SCOPE: '1',
                CHK_MOCKUP: '1',
                CHK_LOGIC: '1',
                CHK_DATA_SOURCE: '1',
                CHK_ACCEPTANCE: '1',
                USER_SIGN_EMPNO: null,
                IS_SIGN_EMPNO: null,
                APPROVER_EMPNO: '99999',
                STATUS: 1,
            }),
            updateForm1SpecConfirmActual: jest.fn().mockResolvedValue({ affected: 1 }),
            updateFormStatus: jest.fn().mockResolvedValue({ affected: 1 }),
        };
        const formCreateService = {
            create: jest.fn().mockResolvedValue({
                status: true,
                data: {
                    NFRMNO: 2,
                    VORGNO: '050601',
                    CYEAR: '26',
                    CYEAR2: '2026',
                    NRUNNO: 1,
                },
            }),
        };
        const formService = {
            getFormno: jest.fn().mockResolvedValue('IS-FORM-2026-000001'),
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
        const fileService = {
            insertFiles: jest.fn().mockResolvedValue([]),
            deleteFileByIds: jest.fn().mockResolvedValue(true),
        };
        const isForm3Service = {
            autoCreateFromForm1: jest.fn().mockResolvedValue({
                status: true,
                createdCount: 2,
                skippedCount: 0,
            }),
        };

        const deps = {
            reqRepo,
            form1Repo,
            devRepo,
            formmstRepo,
            fileRepo,
            repo,
            formCreateService,
            formService,
            flowService,
            doactionFlowService,
            formLinkService,
            fileService,
            isForm3Service,
            ...overrides,
        };

        const service = new IsForm2Service(
            deps.reqRepo as any,
            deps.form1Repo as any,
            deps.devRepo as any,
            deps.formmstRepo as any,
            deps.fileRepo as any,
            deps.repo as any,
            deps.formCreateService as any,
            deps.formService as any,
            deps.flowService as any,
            deps.doactionFlowService as any,
            deps.formLinkService as any,
            deps.fileService as any,
            deps.isForm3Service as any,
        );

        return { service, deps };
    }

    it('autoCreateFromForm1 creates 1 draft IS-FORM2 per FORM-1 and is idempotent', async () => {
        const { service, deps } = createService();

        const res1 = await service.autoCreateFromForm1(
            { ...mockForm1Key, APPROVER_EMPNO: '99999' },
            '127.0.0.1',
        );
        expect(res1.status).toBe(true);
        expect(res1.idempotent).toBe(false);
        expect(deps.formCreateService.create).toHaveBeenCalledWith(
            expect.objectContaining({
                NFRMNO: 2,
                REQBY: '11111',
                INPUTBY: '22222',
                DRAFT: '0',
            }),
            '127.0.0.1',
        );

        deps.repo.findByRefForm1.mockResolvedValueOnce([
            {
                NFRMNO: 2,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 1,
                form: { CST: '0' },
            },
        ]);
        const res2 = await service.autoCreateFromForm1(mockForm1Key, '127.0.0.1');
        expect(res2.idempotent).toBe(true);
        expect(deps.formCreateService.create).toHaveBeenCalledTimes(1);
    });

    it('update blocks submission when Readiness Checklist is incomplete', async () => {
        const { service } = createService();

        await expect(
            service.update('127.0.0.1', {
                NFRMNO: 2,
                VORGNO: '050601',
                CYEAR: '26',
                CYEAR2: '2026',
                NRUNNO: 1,
                EMPNO: '22222',
                CHK_MOCKUP: '0',
            }),
        ).rejects.toThrow(BadRequestException);
    });

    it('confirmSpec waits for both USER and IS sign-off before syncing FORM-1 and creating FORM-3', async () => {
        const { service, deps } = createService();

        // Step 1: Only USER signs off -> should NOT create FORM-3 yet
        const resUser = await service.confirmSpec('127.0.0.1', {
            NFRMNO: 2,
            VORGNO: '050601',
            CYEAR: '26',
            CYEAR2: '2026',
            NRUNNO: 1,
            EMPNO: '11111',
            ACTION: 'confirm',
            SIDE: 'USER',
        });
        expect(resUser.specConfirmed).toBe(false);
        expect(deps.repo.updateForm1SpecConfirmActual).not.toHaveBeenCalled();
        expect(deps.isForm3Service.autoCreateFromForm1).not.toHaveBeenCalled();

        // Step 2: IS signs off after USER already signed -> triggers FORM-1 sync + FORM-3 auto-create
        deps.repo.findRequestOne.mockResolvedValueOnce({
            ...(await deps.repo.findRequestOne()),
            USER_SIGN_EMPNO: '11111',
            USER_SIGN_AT: new Date(),
        });

        const resIs = await service.confirmSpec('127.0.0.1', {
            NFRMNO: 2,
            VORGNO: '050601',
            CYEAR: '26',
            CYEAR2: '2026',
            NRUNNO: 1,
            EMPNO: '99999',
            ACTION: 'confirm',
            SIDE: 'IS',
        });
        expect(resIs.specConfirmed).toBe(true);
        expect(deps.repo.updateForm1SpecConfirmActual).toHaveBeenCalledTimes(1);
        expect(deps.isForm3Service.autoCreateFromForm1).toHaveBeenCalledWith(
            expect.objectContaining({
                ...mockForm1Key,
                APPROVER_EMPNO: '99999',
            }),
            '127.0.0.1',
        );
    });

    it('confirmSpec return action resets FORM-2 to draft and clears sign-offs', async () => {
        const { service, deps } = createService();

        const res = await service.confirmSpec('127.0.0.1', {
            NFRMNO: 2,
            VORGNO: '050601',
            CYEAR: '26',
            CYEAR2: '2026',
            NRUNNO: 1,
            EMPNO: '11111',
            ACTION: 'return',
            REMARK: 'Need clearer report columns',
        });

        expect(res.returned).toBe(true);
        expect(deps.repo.saveRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                STATUS: 0,
                USER_SIGN_EMPNO: null,
                IS_SIGN_EMPNO: null,
            }),
        );
        expect(deps.repo.updateFormStatus).toHaveBeenCalledWith(expect.anything(), '0');
    });
});
