export const UAT_PASS_THRESHOLD_PCT = 80;

export interface UatTesterSummary {
    empno: string;
    passCount: number;
    failCount: number;
    naCount: number;
    evaluatedCount: number;
    passRate: number | null;
}

export interface UatSummary {
    passCount: number;
    failCount: number;
    naCount: number;
    pendingCount: number;
    evaluatedCount: number;
    totalCount: number;
    passRate: number | null;
    threshold: number;
    resultStatus: 'PASS' | 'FAIL' | 'PENDING' | 'REJECTED';
    isPassed: boolean;
    needsRedo: boolean;
    byTester: UatTesterSummary[];
}

function normalizeResult(val?: string | null): 'PASS' | 'FAIL' | 'NA' | 'PENDING' {
    const up = String(val ?? '').trim().toUpperCase();
    if (up === 'PASS' || up === 'PASSED' || up === 'OK' || up === '1') return 'PASS';
    if (up === 'FAIL' || up === 'FAILED' || up === 'NG' || up === '0') return 'FAIL';
    if (up === 'NA' || up === 'N/A' || up === 'SKIP') return 'NA';
    return 'PENDING';
}

function roundPct(pass: number, evaluated: number): number | null {
    if (evaluated <= 0) return null;
    return Math.round((pass / evaluated) * 10000) / 100;
}

/**
 * Compute overall IS-UAT summary across all testers.
 * Rule:
 *   - Form flow itself completes with CST = '2' (Approved).
 *   - Gate result is evaluated from combined checksheet PASS rate across all testers.
 *   - passRate >= 80% => PASS; passRate < 80% => FAIL (needsRedo = true).
 */
export function computeUatSummary(params: {
    cst?: string | null;
    testers?: Array<{ TESTER_EMPNO?: string; empno?: string; TEST_STATUS?: string; status?: string }>;
    checksheets?: Array<{ SEQ?: number; TEST_RESULT?: string | null; TESTED_BY?: string | null }>;
    checksheetResults?: Array<{
        SEQ?: number;
        TESTER_EMPNO?: string;
        TEST_RESULT?: string | null;
    }>;
    threshold?: number;
}): UatSummary {
    const threshold = params.threshold ?? UAT_PASS_THRESHOLD_PCT;
    const cst = String(params.cst ?? '').trim();
    const testers = Array.isArray(params.testers) ? params.testers : [];
    const checksheets = Array.isArray(params.checksheets) ? params.checksheets : [];
    const results = Array.isArray(params.checksheetResults) ? params.checksheetResults : [];

    const byTesterMap = new Map<
        string,
        { passCount: number; failCount: number; naCount: number }
    >();
    for (const t of testers) {
        const empno = String(t.TESTER_EMPNO ?? t.empno ?? '').trim();
        if (empno && !byTesterMap.has(empno)) {
            byTesterMap.set(empno, { passCount: 0, failCount: 0, naCount: 0 });
        }
    }

    let passCount = 0;
    let failCount = 0;
    let naCount = 0;
    let pendingCount = 0;
    let totalCount = 0;

    if (results.length > 0) {
        // Primary mode: per-tester checksheet results
        const expectedTotal =
            checksheets.length > 0 && testers.length > 0
                ? checksheets.length * testers.length
                : results.length;
        totalCount = Math.max(expectedTotal, results.length);

        for (const r of results) {
            const norm = normalizeResult(r.TEST_RESULT);
            const empno = String(r.TESTER_EMPNO ?? '').trim();
            if (empno && !byTesterMap.has(empno)) {
                byTesterMap.set(empno, { passCount: 0, failCount: 0, naCount: 0 });
            }
            const bucket = empno ? byTesterMap.get(empno) : undefined;

            if (norm === 'PASS') {
                passCount += 1;
                if (bucket) bucket.passCount += 1;
            } else if (norm === 'FAIL') {
                failCount += 1;
                if (bucket) bucket.failCount += 1;
            } else if (norm === 'NA') {
                naCount += 1;
                if (bucket) bucket.naCount += 1;
            } else {
                pendingCount += 1;
            }
        }
        const recorded = passCount + failCount + naCount + pendingCount;
        if (totalCount > recorded) {
            pendingCount += totalCount - recorded;
        }
    } else if (checksheets.length > 0) {
        // Fallback mode: results stored directly on ISUAT_CHECKSHEET
        totalCount = checksheets.length;
        for (const item of checksheets) {
            const norm = normalizeResult(item.TEST_RESULT);
            const empno = String(item.TESTED_BY ?? '').trim();
            const bucket = empno ? byTesterMap.get(empno) : undefined;
            if (norm === 'PASS') {
                passCount += 1;
                if (bucket) bucket.passCount += 1;
            } else if (norm === 'FAIL') {
                failCount += 1;
                if (bucket) bucket.failCount += 1;
            } else if (norm === 'NA') {
                naCount += 1;
                if (bucket) bucket.naCount += 1;
            } else {
                pendingCount += 1;
            }
        }
    } else if (testers.length > 0) {
        // Attachment-only UAT (no checksheet rows): derive from tester statuses
        totalCount = testers.length;
        for (const t of testers) {
            const empno = String(t.TESTER_EMPNO ?? t.empno ?? '').trim();
            const rawStatus = String(t.TEST_STATUS ?? t.status ?? 'PENDING').trim().toUpperCase();
            const bucket = empno ? byTesterMap.get(empno) : undefined;
            if (rawStatus === 'PASS' || (rawStatus === 'PENDING' && cst === '2')) {
                passCount += 1;
                if (bucket) bucket.passCount += 1;
            } else if (rawStatus === 'FAIL') {
                failCount += 1;
                if (bucket) bucket.failCount += 1;
            } else {
                pendingCount += 1;
            }
        }
    }

    const evaluatedCount = passCount + failCount;
    const passRate = roundPct(passCount, evaluatedCount);

    const byTester: UatTesterSummary[] = Array.from(byTesterMap.entries()).map(([empno, stats]) => {
        const evaluated = stats.passCount + stats.failCount;
        return {
            empno,
            passCount: stats.passCount,
            failCount: stats.failCount,
            naCount: stats.naCount,
            evaluatedCount: evaluated,
            passRate: roundPct(stats.passCount, evaluated),
        };
    });

    let resultStatus: UatSummary['resultStatus'] = 'PENDING';
    let isPassed = false;
    let needsRedo = false;

    if (cst === '3') {
        resultStatus = 'REJECTED';
        isPassed = false;
        needsRedo = true;
    } else if (cst === '2') {
        if (passRate !== null) {
            if (passRate >= threshold) {
                resultStatus = 'PASS';
                isPassed = true;
                needsRedo = false;
            } else {
                resultStatus = 'FAIL';
                isPassed = false;
                needsRedo = true;
            }
        } else if (checksheets.length === 0 && testers.length > 0) {
            // Attachment-only approved form
            resultStatus = 'PASS';
            isPassed = true;
            needsRedo = false;
        } else {
            // Approved form with checksheet items, but none were marked PASS/FAIL
            resultStatus = 'FAIL';
            isPassed = false;
            needsRedo = true;
        }
    }

    return {
        passCount,
        failCount,
        naCount,
        pendingCount,
        evaluatedCount,
        totalCount,
        passRate,
        threshold,
        resultStatus,
        isPassed,
        needsRedo,
        byTester,
    };
}
