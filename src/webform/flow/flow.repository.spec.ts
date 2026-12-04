import { Brackets } from 'typeorm';
import { FlowRepository } from './flow.repository';

describe('FlowRepository.getFlowTree', () => {
    it('includes the workflow type used to identify requester-supervisor steps', () => {
        const query = jest.fn();
        const repo: FlowRepository = Object.assign(Object.create(FlowRepository.prototype), {
            dataSource: { manager: { getRepository: () => ({ query }) } },
        });
        const form = { NFRMNO: 1, VORGNO: 'ORG', CYEAR: '26', CYEAR2: '2026', NRUNNO: 1 };
        repo.getFlowTree(form);
        expect(query.mock.calls[0][0]).toContain('F.CTYPE');
        expect(query.mock.calls[0][1]).toEqual([1, 'ORG', '26', '2026', 1]);
    });
});

describe('FlowRepository.getFlowTreeNosql', () => {
    it('builds ordered flow tree with LEVEL and CTYPE in TypeScript', async () => {
        const rawRows = [
            { CSTEPNO: '02', CSTEPNEXTNO: '00', CSTART: '0', CTYPE: '2', VAPVNO: '00002' },
            { CSTEPNO: '--', CSTEPNEXTNO: '01', CSTART: '1', CTYPE: '0', VAPVNO: '00000' },
            { CSTEPNO: '01', CSTEPNEXTNO: '02', CSTART: '0', CTYPE: '1', VAPVNO: '00001' },
        ];
        const qb = {
            innerJoin: jest.fn().mockReturnThis(),
            select: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getRawMany: jest.fn().mockResolvedValue(rawRows),
        };
        const repo: FlowRepository = Object.assign(Object.create(FlowRepository.prototype), {
            dataSource: {
                manager: {
                    getRepository: () => ({
                        createQueryBuilder: () => qb,
                    }),
                },
            },
        });
        const form = { NFRMNO: 1, VORGNO: 'ORG', CYEAR: '26', CYEAR2: '2026', NRUNNO: 1 };
        const result = await repo.getFlowTreeNosql(form);
        expect(result.map((r) => ({ LEVEL: r.LEVEL, CSTEPNO: r.CSTEPNO, CTYPE: r.CTYPE }))).toEqual([
            { LEVEL: 1, CSTEPNO: '--', CTYPE: '0' },
            { LEVEL: 2, CSTEPNO: '01', CTYPE: '1' },
            { LEVEL: 3, CSTEPNO: '02', CTYPE: '2' },
        ]);
    });
});

describe('FlowRepository.doactionUpdateFlow', () => {
    function createRepository() {
        const whereClauses: Array<{ clause: string; params?: Record<string, any> }> = [];
        const qb = {
            update: jest.fn().mockReturnThis(),
            set: jest.fn().mockReturnThis(),
            where: jest.fn((clause: any, params?: any) => {
                if (clause instanceof Brackets) {
                    const sub = {
                        where: (c: string, p?: any) => {
                            whereClauses.push({ clause: c, params: p });
                            return sub;
                        },
                        andWhere: (c: string, p?: any) => {
                            whereClauses.push({ clause: c, params: p });
                            return sub;
                        },
                        orWhere: (c: string, p?: any) => {
                            whereClauses.push({ clause: c, params: p });
                            return sub;
                        },
                    };
                    clause.whereFactory(sub as any);
                } else {
                    whereClauses.push({ clause, params });
                }
                return qb;
            }),
            andWhere: jest.fn((clause: any, params?: any) => {
                if (clause instanceof Brackets) {
                    const sub = {
                        where: (c: string, p?: any) => {
                            whereClauses.push({ clause: c, params: p });
                            return sub;
                        },
                        andWhere: (c: string, p?: any) => {
                            whereClauses.push({ clause: c, params: p });
                            return sub;
                        },
                        orWhere: (c: string, p?: any) => {
                            whereClauses.push({ clause: c, params: p });
                            return sub;
                        },
                    };
                    clause.whereFactory(sub as any);
                } else {
                    whereClauses.push({ clause, params });
                }
                return qb;
            }),
            execute: jest.fn().mockResolvedValue({ affected: 1 }),
        };
        const repo: FlowRepository = Object.assign(Object.create(FlowRepository.prototype), {
            dataSource: {
                manager: {
                    getRepository: () => ({
                        createQueryBuilder: () => qb,
                    }),
                },
            },
            APV_TYPE_SINGLE: '1',
            APV_TYPE_MULTIPLE_CO: '3',
            APPLY_ALL_NONE: '0',
            APPLY_ALL_APV: '1',
            APPLY_ALL_REJ: '2',
            APPLY_ALL_BOTH: '3',
        });
        return { repo, qb, whereClauses };
    }

    it.each(['1', '3'])('excludes other protected steps for approver type %s', async (type) => {
        const { repo, qb, whereClauses } = createRepository();
        await repo.doactionUpdateFlow(
            { CSTEPNO: '02', CAPVTYPE: type, CAPPLYALL: '1' },
            { VREALAPV: '07059', DAPVDATE: '2026-11-29' },
            '01',
        );
        const allClauses = whereClauses.map((w) => w.clause).join(' ');
        const allParams = Object.assign({}, ...whereClauses.map((w) => w.params ?? {}));

        expect(qb.set.mock.calls[0][0].DAPVDATE).toBeInstanceOf(Date);
        expect(allClauses).toContain(
            "(CSTEPNO = :stepNo OR COALESCE(TRIM(CEXTDATA), ' ') <> :excludedStepTag)",
        );
        expect(allParams).toMatchObject({ stepNo: '02', excludedStepTag: '01' });
        expect(allClauses).toContain('VAPVNO = :apv1 OR VREPNO = :rep1');
        expect(qb.execute).toHaveBeenCalledTimes(1);
    });

    it('does not change apply-all behavior when no protection is requested', async () => {
        const { repo, whereClauses } = createRepository();
        await repo.doactionUpdateFlow(
            { CSTEPNO: '02', CAPVTYPE: '1', CAPPLYALL: '1' },
            { VREALAPV: '07059', DAPVDATE: '2026-11-29' },
        );
        const allClauses = whereClauses.map((w) => w.clause).join(' ');
        const allParams = Object.assign({}, ...whereClauses.map((w) => w.params ?? {}));

        expect(allClauses).toContain('CSTEPNO = :stepNo');
        expect(allClauses).toContain('(VAPVNO = :apv1 OR VREPNO = :rep1)');
        expect(allClauses).not.toContain(':excludedStepTag');
        expect(allParams).not.toHaveProperty('excludedStepTag');
    });
});
