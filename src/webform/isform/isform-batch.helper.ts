import { FindOptionsOrder, In, Repository } from 'typeorm';
import { User } from 'src/common/Entities/amec/views/user.entity';

export interface FormCompositeKey {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

const ORACLE_IN_CHUNK_SIZE = 500;

export const SAFE_USER_SELECT_FIELDS: (keyof User)[] = [
    'SEMPNO',
    'SEMPPRE',
    'SNAME',
    'SRECMAIL',
    'SSECCODE',
    'SSEC',
    'SDEPCODE',
    'SDEPT',
    'SDIVCODE',
    'SDIV',
    'SPOSCODE',
    'SPOSNAME',
    'SPOSITION',
    'CSTATUS',
    'SEMPENCODE',
    'MEMEML',
    'SEMPPRT',
    'STNAME',
    'STARTDATE',
    'NTELNO',
    'BIRTHDAY',
];

export function makeFormKey(k: Partial<FormCompositeKey> | null | undefined): string {
    if (
        !k ||
        k.NFRMNO === undefined ||
        k.NFRMNO === null ||
        !k.VORGNO ||
        !k.CYEAR ||
        !k.CYEAR2 ||
        k.NRUNNO === undefined ||
        k.NRUNNO === null
    ) {
        return '';
    }
    return `${k.NFRMNO}|${k.VORGNO}|${k.CYEAR}|${k.CYEAR2}|${k.NRUNNO}`;
}

export function chunkArray<T>(items: T[], size = ORACLE_IN_CHUNK_SIZE): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
        chunks.push(items.slice(i, i + size));
    }
    return chunks;
}

/**
 * Batch-fetches rows sharing composite form keys (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO)
 * by grouping on the 4-column prefix and querying NRUNNO IN (...) in Oracle-safe chunks.
 */
export async function fetchByFormKeys<T extends Partial<FormCompositeKey>>(
    repo: Repository<T>,
    keys: Array<Partial<FormCompositeKey> | null | undefined>,
    order?: FindOptionsOrder<T>,
): Promise<T[]> {
    const groups = new Map<
        string,
        { NFRMNO: number; VORGNO: string; CYEAR: string; CYEAR2: string; runNos: Set<number> }
    >();

    for (const k of keys) {
        if (!makeFormKey(k)) continue;
        const prefix = `${k!.NFRMNO}|${k!.VORGNO}|${k!.CYEAR}|${k!.CYEAR2}`;
        let group = groups.get(prefix);
        if (!group) {
            group = {
                NFRMNO: Number(k!.NFRMNO),
                VORGNO: String(k!.VORGNO),
                CYEAR: String(k!.CYEAR),
                CYEAR2: String(k!.CYEAR2),
                runNos: new Set<number>(),
            };
            groups.set(prefix, group);
        }
        group.runNos.add(Number(k!.NRUNNO));
    }

    if (groups.size === 0) return [];

    const tasks: Promise<T[]>[] = [];
    for (const group of groups.values()) {
        const chunks = chunkArray(Array.from(group.runNos));
        for (const runNoChunk of chunks) {
            tasks.push(
                repo.find({
                    where: {
                        NFRMNO: group.NFRMNO,
                        VORGNO: group.VORGNO,
                        CYEAR: group.CYEAR,
                        CYEAR2: group.CYEAR2,
                        NRUNNO: In(runNoChunk),
                    } as any,
                    ...(order ? { order } : {}),
                }),
            );
        }
    }

    const batches = await Promise.all(tasks);
    return batches.flat();
}

export function groupByFormKey<T extends Partial<FormCompositeKey>>(items: T[]): Map<string, T[]> {
    const map = new Map<string, T[]>();
    for (const item of items) {
        const key = makeFormKey(item);
        if (!key) continue;
        const list = map.get(key);
        if (list) {
            list.push(item);
        } else {
            map.set(key, [item]);
        }
    }
    return map;
}

/**
 * Batch-fetches AMEC.AMECUSERALL rows once for a deduplicated list of SEMPNOs,
 * avoiding repeated view JOINs and omitting sensitive columns such as SPASSWORD1.
 */
export async function fetchUsersByEmpNos(
    userRepo: Repository<User>,
    empNos: Array<string | null | undefined>,
): Promise<Map<string, User>> {
    const unique = Array.from(
        new Set(
            empNos
                .map((e) => (typeof e === 'string' ? e.trim() : ''))
                .filter((e) => e.length > 0),
        ),
    );

    const map = new Map<string, User>();
    if (unique.length === 0) return map;

    const batches = await Promise.all(
        chunkArray(unique).map((chunk) =>
            userRepo.find({
                select: SAFE_USER_SELECT_FIELDS,
                where: { SEMPNO: In(chunk) },
            }),
        ),
    );

    for (const user of batches.flat()) {
        if (!user?.SEMPNO) continue;
        map.set(user.SEMPNO, user);
        const trimmed = user.SEMPNO.trim();
        if (trimmed !== user.SEMPNO) {
            map.set(trimmed, user);
        }
    }

    return map;
}

export function lookupUser(
    userMap: Map<string, User>,
    empNo: string | null | undefined,
): User | null {
    if (!empNo) return null;
    return userMap.get(empNo) ?? userMap.get(empNo.trim()) ?? null;
}
