import { IsDevReportService } from './is-dev-report.service';

describe('IsDevReportService', () => {
    const mockOrgs = [
        {
            SDIVCODE: '050000',
            SDIV: 'IT & Engineering Div',
            SDEPCODE: '050601',
            SDEPT: 'Information Systems Dept',
            SSECCODE: '050604',
            SSEC: 'IS Development Sec',
            CSTATUS: '1',
        },
        {
            SDIVCODE: '050000',
            SDIV: 'IT & Engineering Div',
            SDEPCODE: '051401',
            SDEPT: 'Industrial Engineering Dept',
            SSECCODE: '051402',
            SSEC: 'IE Automation Sec',
            CSTATUS: '1',
        },
        {
            SDIVCODE: '080000',
            SDIV: 'Finance & Accounting Div',
            SDEPCODE: '080101',
            SDEPT: 'Finance Dept',
            SSECCODE: '080102',
            SSEC: 'Cost Accounting Sec',
            CSTATUS: '1',
        },
    ];

    const mockStatuses = [
        { STATUS_ID: 1, STATUS_ACTION: 'Pending', STATUS_DESC: 'Waiting Approval', STATUS_CLASS: 'warning' },
        { STATUS_ID: 2, STATUS_ACTION: 'Developing', STATUS_DESC: 'In Progress', STATUS_CLASS: 'info' },
        { STATUS_ID: 3, STATUS_ACTION: 'Completed', STATUS_DESC: 'Completed', STATUS_CLASS: 'success' },
        { STATUS_ID: 4, STATUS_ACTION: 'Cancelled', STATUS_DESC: 'Cancelled', STATUS_CLASS: 'error' },
    ];

    const mockRequests = [
        {
            NFRMNO: 13, VORGNO: '050601', CYEAR: '25', CYEAR2: '2026', NRUNNO: 1,
            CATEGORY: 1, JOBTYPE: 1, STATUS: 2, PLANYEAR: 2026,
            SYSTEMNAME: 'IE Cost Tracker', TITLE: 'Annual IE Cost System',
            REQ_ORG: '051402', // Section code inside dept 051401, div 050000
            REQ_PIC: '10001', REQ_DATE: new Date('2026-01-10'),
            DEV_START_PLAN: new Date('2026-01-15'), DEV_END_PLAN: new Date('2020-01-01'), // overdue
            DEV_START_ACTUAL: new Date('2026-01-16'), DEV_END_ACTUAL: null,
            category: { CATEGORY_ID: 1, CATEGORY_NAME: 'Annual Development Plan' },
            type: { TYPE_ID: 1, TYPE_DESC: 'New Program' },
            objective: { OBJ_ID: 1, OBJ_NAME: 'Cost Reduction' },
            status: mockStatuses[1],
            requester: { SEMPNO: '10001', SNAME: 'Somchai IE', SDIVCODE: '050000', SDEPCODE: '051401', SSECCODE: '051402' },
            form: { CST: '1', DREQDATE: new Date('2026-01-10'), formmst: { VANAME: 'IS-FORM1' } },
            developers: [{ DEV_SEQ: 1, DEV_PIC: '24008', DEV_PLANTIME: 40, DEV_ACTUALTIME: 25, info: { SNAME: 'Dev A' } }],
            benefits: [{ BENEFIT_TYPE: 2, BENEFIT_CURRENT: 100, BENEFIT_AFTER: 40 }],
            manhours: [{ POSITION: '40', COST: 500, HOURS_PRESENT: 100, HOURS_AFTER: 20 }],
            investments: [{ DEVICE: 1, QTY: 2, PRICE: 10000 }],
        },
        {
            NFRMNO: 14, VORGNO: '050601', CYEAR: '25', CYEAR2: '2026', NRUNNO: 2,
            CATEGORY: 2, JOBTYPE: 2, STATUS: 3, PLANYEAR: 2026,
            SYSTEMNAME: 'Finance Export', TITLE: 'Modify Tax Export',
            REQ_ORG: '080102', // Section code inside dept 080101, div 080000
            REQ_PIC: '20001', REQ_DATE: new Date('2026-02-01'),
            DEV_START_PLAN: new Date('2026-02-05'), DEV_END_PLAN: new Date('2026-02-20'),
            DEV_START_ACTUAL: new Date('2026-02-05'), DEV_END_ACTUAL: new Date('2026-02-18'),
            category: { CATEGORY_ID: 2, CATEGORY_NAME: 'Workflow Request' },
            type: { TYPE_ID: 2, TYPE_DESC: 'Modify Program' },
            objective: { OBJ_ID: 2, OBJ_NAME: 'Efficiency' },
            status: mockStatuses[2],
            requester: { SEMPNO: '20001', SNAME: 'Suda Fin', SDIVCODE: '080000', SDEPCODE: '080101', SSECCODE: '080102' },
            form: { CST: '2', DREQDATE: new Date('2026-02-01'), formmst: { VANAME: 'IS-DEV' } },
            developers: [],
            benefits: [],
            manhours: [],
            investments: [],
        },
        {
            NFRMNO: 14, VORGNO: '050601', CYEAR: '25', CYEAR2: '2026', NRUNNO: 3,
            CATEGORY: 2, JOBTYPE: 1, STATUS: 1, PLANYEAR: 2026,
            SYSTEMNAME: 'IS Portal', TITLE: 'Draft Portal Request',
            REQ_ORG: '050604', // Section code inside dept 050601, div 050000
            REQ_PIC: '24008', REQ_DATE: new Date('2026-03-01'),
            DEV_START_PLAN: null, DEV_END_PLAN: null,
            DEV_START_ACTUAL: null, DEV_END_ACTUAL: null,
            category: { CATEGORY_ID: 2, CATEGORY_NAME: 'Workflow Request' },
            type: { TYPE_ID: 1, TYPE_DESC: 'New Program' },
            objective: null,
            status: mockStatuses[0],
            requester: { SEMPNO: '24008', SNAME: 'Dev A', SDIVCODE: '050000', SDEPCODE: '050601', SSECCODE: '050604' },
            form: { CST: '0', DREQDATE: new Date('2026-03-01'), formmst: { VANAME: 'IS-DEV' } },
            developers: [],
            benefits: [],
            manhours: [],
            investments: [],
        },
    ];

    const mockForm2List = [
        {
            NFRMNO: 20, VORGNO: '050601', CYEAR: '25', CYEAR2: '2026', NRUNNO: 101,
            REF_NFRMNO: 13, REF_VORGNO: '050601', REF_CYEAR: '25', REF_CYEAR2: '2026', REF_NRUNNO: 1,
            CHK_SCOPE: '1', CHK_MOCKUP: '1', CHK_LOGIC: '0', CHK_DATA_SOURCE: '0', CHK_ACCEPTANCE: '0',
            STATUS: 0, USER_SIGN_EMPNO: null, USER_SIGN_AT: null, IS_SIGN_EMPNO: null, IS_SIGN_AT: null,
            SPEC_CONFIRMED_DATE: null, REMARK: 'Waiting user to clarify logic',
            form: { CST: '0', formmst: { VANAME: 'IS-FORM2' } },
        },
        {
            NFRMNO: 20, VORGNO: '050601', CYEAR: '25', CYEAR2: '2026', NRUNNO: 102,
            REF_NFRMNO: 14, REF_VORGNO: '050601', REF_CYEAR: '25', REF_CYEAR2: '2026', REF_NRUNNO: 2,
            CHK_SCOPE: '1', CHK_MOCKUP: '1', CHK_LOGIC: '1', CHK_DATA_SOURCE: '1', CHK_ACCEPTANCE: '1',
            STATUS: 2, USER_SIGN_EMPNO: '20001', USER_SIGN_AT: new Date('2026-02-04'),
            IS_SIGN_EMPNO: '24008', IS_SIGN_AT: new Date('2026-02-04'),
            SPEC_CONFIRMED_DATE: new Date('2026-02-04'), REMARK: null,
            form: { CST: '2', formmst: { VANAME: 'IS-FORM2' } },
            userSignerInfo: { SNAME: 'Suda Fin' },
            isSignerInfo: { SNAME: 'Dev A' },
        },
    ];

    function createService(userRecord: Record<string, any>) {
        const qb: any = {
            leftJoinAndSelect: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            addOrderBy: jest.fn().mockReturnThis(),
            getMany: jest.fn().mockResolvedValue(mockRequests),
        };
        const f2Qb: any = {
            leftJoinAndSelect: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            getMany: jest.fn().mockResolvedValue(mockForm2List),
        };
        const reqRepo: any = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
        const statusRepo: any = { find: jest.fn().mockResolvedValue(mockStatuses) };
        const typeRepo: any = { find: jest.fn().mockResolvedValue([]) };
        const categoryRepo: any = { find: jest.fn().mockResolvedValue([]) };
        const form2Repo: any = { createQueryBuilder: jest.fn().mockReturnValue(f2Qb) };
        const orgRepo: any = { find: jest.fn().mockResolvedValue(mockOrgs) };
        const usersService: any = { search: jest.fn().mockResolvedValue([userRecord]) };

        return new IsDevReportService(
            reqRepo,
            statusRepo,
            typeRepo,
            categoryRepo,
            form2Repo,
            orgRepo,
            usersService,
        );
    }

    it('grants ALL scope to department 050601 (IS Developers) and computes ROI + overdue', async () => {
        const svc = createService({
            SEMPNO: '24008', SNAME: 'Dev A', SDEPCODE: '050601', SDEPT: 'IS', SDIVCODE: '050000', SDIV: 'IT Div', SPOSCODE: '50',
        });

        const res = await svc.getReport({ EMPNO: '24008' });
        expect(res.scope.level).toBe('ALL');
        expect(res.rows).toHaveLength(3);
        expect(res.kpi).toMatchObject({
            total: 3,
            form1: 1,
            isDev: 2,
            pending: 1,
            inProgress: 1,
            completed: 1,
            overdue: 1,
        });
        // Check ROI on row 1: benefit saving 60 KBath + labor (80*500/1000 = 40 KBath) = 100 KBath; invest = 20 KBath; net = 80 KBath
        const row1 = res.rows.find((r) => r.NRUNNO === 1);
        expect(row1?.ROI).toMatchObject({
            laborHoursSaved: 80,
            totalSavingKBaht: 100,
            investmentKBaht: 20,
            netBenefitKBaht: 80,
        });
    });

    it('grants DIVISION scope to executives with SPOSCODE <= 11', async () => {
        const svc = createService({
            SEMPNO: '00010', SNAME: 'Exec IT', SDEPCODE: '051401', SDEPT: 'IE', SDIVCODE: '050000', SDIV: 'IT Div', SPOSCODE: '11',
        });

        const res = await svc.getReport({ EMPNO: '00010' });
        expect(res.scope.level).toBe('DIVISION');
        // Sees both 051401 and 050601 (same division 050000), excludes Finance (080000)
        expect(res.rows.map((r) => r.NRUNNO).sort()).toEqual([1, 3]);
    });

    it('restricts regular users (SPOSCODE > 11, dept != 050601) to their own DEPARTMENT even if they pass another SDEPCODE', async () => {
        const svc = createService({
            SEMPNO: '10001', SNAME: 'Somchai IE', SDEPCODE: '051401', SDEPT: 'IE', SDIVCODE: '050000', SDIV: 'IT Div', SPOSCODE: '40',
        });

        // Attempt to tamper SDEPCODE to 080101 should be ignored by server-side scope
        const res = await svc.getReport({ EMPNO: '10001', SDEPCODE: '080101' });
        expect(res.scope.level).toBe('DEPARTMENT');
        expect(res.rows.map((r) => r.NRUNNO)).toEqual([1]);
    });

    it('supports toggling CST workflow statuses (e.g. excluding Draft CST=0)', async () => {
        const svc = createService({
            SEMPNO: '24008', SNAME: 'Dev A', SDEPCODE: '050601', SDEPT: 'IS', SDIVCODE: '050000', SDIV: 'IT Div', SPOSCODE: '50',
        });

        const res = await svc.getReport({ EMPNO: '24008', CST: ['1', '2'] });
        expect(res.rows.map((r) => r.NRUNNO).sort()).toEqual([1, 2]);
    });

    it('identifies Form 2 spec confirmation states and filters USER_UNCONFIRMED requests', async () => {
        const svc = createService({
            SEMPNO: '24008', SNAME: 'Dev A', SDEPCODE: '050601', SDEPT: 'IS', SDIVCODE: '050000', SDIV: 'IT Div', SPOSCODE: '50',
        });

        const all = await svc.getReport({ EMPNO: '24008' });
        const row1 = all.rows.find((r) => r.NRUNNO === 1);
        const row2 = all.rows.find((r) => r.NRUNNO === 2);
        const row3 = all.rows.find((r) => r.NRUNNO === 3);

        // Row 1 has Form 2 in Draft with only 2/5 checklist items -> user cannot confirm yet
        expect(row1?.SPEC_CONFIRM).toMatchObject({
            hasForm2: true,
            state: 'DRAFT_INCOMPLETE',
            userConfirmed: false,
            userUnconfirmed: true,
            checklistDone: 2,
            checklistTotal: 5,
        });
        expect(row1?.SPEC_CONFIRM.missingChecklist).toEqual([
            'Business Logic',
            'Data Source',
            'Acceptance Criteria',
        ]);

        // Row 2 has Form 2 confirmed by both User and IS
        expect(row2?.SPEC_CONFIRM).toMatchObject({
            hasForm2: true,
            state: 'CONFIRMED',
            userConfirmed: true,
            isConfirmed: true,
            userUnconfirmed: false,
        });

        // Row 3 has no Form 2 yet
        expect(row3?.SPEC_CONFIRM).toMatchObject({
            hasForm2: false,
            state: 'NO_FORM2',
            userUnconfirmed: true,
        });

        expect(all.kpi.specUnconfirmed).toBe(2);

        // Filter specifically for requests where user has not confirmed spec
        const unconfirmedOnly = await svc.getReport({
            EMPNO: '24008',
            SPEC_STATUS: 'USER_UNCONFIRMED',
        });
        expect(unconfirmedOnly.rows.map((r) => r.NRUNNO).sort()).toEqual([1, 3]);
    });
});
