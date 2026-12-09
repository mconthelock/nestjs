import { In, Not, Repository } from 'typeorm';
import { SEQUENCEORG } from 'src/common/Entities/webform/table/SEQUENCEORG.entity';
import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';

const DEFAULT_CHUNK_SIZE = 500;
const MAX_ORG_DEPTH = 20;

async function findInChunks<T, K>(
    items: K[],
    fetcher: (chunk: K[]) => Promise<T[]>,
    chunkSize = DEFAULT_CHUNK_SIZE,
): Promise<T[]> {
    const results: T[] = [];
    for (let i = 0; i < items.length; i += chunkSize) {
        const rows = await fetcher(items.slice(i, i + chunkSize));
        results.push(...rows);
    }
    return results;
}

export async function findManagersByEmpno(
    seqRepo: Repository<SEQUENCEORG>,
    empno: string,
    selectFields?: string[],
) {
    const query = seqRepo
        .createQueryBuilder('seq')
        .select('seq.HEADNO', 'HEADNO')
        .where('seq.EMPNO = :empno', { empno })
        .andWhere((qb) => {
            const subQuery = qb
                .subQuery()
                .select('u.SPOSCODE')
                .from(AMECUSERALL, 'u')
                .where('u.SEMPNO = :empno2')
                .getQuery();
            return `seq.SPOSCODE = (${subQuery})`;
        })
        .setParameter('empno2', empno)
        .orderBy('seq.CCO', 'ASC');

    if (selectFields?.length) {
        for (const field of new Set(selectFields)) {
            if (field !== 'HEADNO') {
                query.addSelect(`seq.${field}`, field);
            }
        }
    }

    return query.getRawMany();
}

export async function findSubordinatesByEmpno(
    seqRepo: Repository<SEQUENCEORG>,
    userRepo: Repository<AMECUSERALL>,
    empno: string,
    maxDepth = MAX_ORG_DEPTH,
): Promise<AMECUSERALL[]> {
    const visitedPairs = new Set<string>();
    const subordinateEmpnos = new Set<string>();
    const pairKey = (id: string, cco?: string) => `${id}::${cco ?? ''}`;

    const firstLevel = await seqRepo.find({
        select: ['EMPNO', 'HEADNO', 'CCO', 'CCO1'],
        where: { HEADNO: empno, EMPNO: Not(empno) },
    });

    let frontier = firstLevel.filter((row) => {
        if (!row.EMPNO || row.EMPNO === empno) return false;
        subordinateEmpnos.add(row.EMPNO);
        const key = pairKey(row.EMPNO, row.CCO);
        if (visitedPairs.has(key)) return false;
        visitedPairs.add(key);
        return true;
    });

    for (let depth = 0; depth < maxDepth && frontier.length > 0; depth++) {
        const parentPairs = new Set(frontier.map((p) => pairKey(p.EMPNO, p.CCO)));
        const headnos = [...new Set(frontier.map((p) => p.EMPNO))];

        const children = await findInChunks(headnos, (chunk) =>
            seqRepo.find({
                select: ['EMPNO', 'HEADNO', 'CCO', 'CCO1'],
                where: { HEADNO: In(chunk) },
            }),
        );

        frontier = children.filter((child) => {
            if (!child.EMPNO || child.EMPNO === empno) return false;
            if (!parentPairs.has(pairKey(child.HEADNO, child.CCO1))) return false;
            subordinateEmpnos.add(child.EMPNO);
            const key = pairKey(child.EMPNO, child.CCO);
            if (visitedPairs.has(key)) return false;
            visitedPairs.add(key);
            return true;
        });
    }

    const empnoList = [...subordinateEmpnos];
    if (empnoList.length === 0) return [];

    const users = await findInChunks(empnoList, (chunk) =>
        userRepo.find({ where: { SEMPNO: In(chunk), CSTATUS: '1' } }),
    );

    const deduped = new Map<string, AMECUSERALL>();
    for (const user of users) {
        if (user.SEMPNO !== empno && !deduped.has(user.SEMPNO)) {
            deduped.set(user.SEMPNO, user);
        }
    }

    return [...deduped.values()];
}
