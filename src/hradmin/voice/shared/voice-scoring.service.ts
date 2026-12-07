import { Injectable } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';

import { VOICE_ASSIGNMENTS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENTS.entity';
import { VOICE_ASSIGNMENT_ANSWERS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENT_ANSWERS.entity';
import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';
import { VOICE_EVALUATION_RESULTS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_RESULTS.entity';
import { VOICE_NINE_BOX_CONFIG } from 'src/common/Entities/hradmin/table/VOICE_NINE_BOX_CONFIG.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';
import { VOICE_RESULT_FACTORS } from 'src/common/Entities/hradmin/table/VOICE_RESULT_FACTORS.entity';

import { decryptVoiceValue, encryptVoiceValue } from './voice-crypto.util';

export interface CategoryBreadcrumbItem {
    id: number;
    code: string;
    name: string;
    name_en?: string;
    description?: string;
    description_en?: string;
}

export interface DecryptedTierScores {
    SELF: number | null;
    MANAGER: number | null;
    PEER: number | null;
    SUBORDINATE: number | null;
}

export interface CompetencyFactorItem {
    code: string;
    name: string;
    score: number | null;
    tiers: DecryptedTierScores;
    subfactors: Array<{
        name: string;
        score: number | null;
    }>;
}

@Injectable()
export class VoiceScoringService {
    async recalculateEvaluateeResults(
        manager: EntityManager,
        periodId: number,
        evaluateeId: number,
        actor: string,
        now: Date = new Date(),
    ): Promise<void> {
        const evaluatee = await manager.getRepository(VOICE_PERIOD_EVALUATEES).findOne({
            where: { EVALUATEE_ID: evaluateeId },
        });
        if (!evaluatee) return;

        const assignments = await manager.getRepository(VOICE_ASSIGNMENTS).find({
            where: { PERIOD_ID: periodId, EVALUATEE_ID: evaluateeId },
        });
        const activeAssignments = assignments.filter((a) => a.STATUS !== 'DECLINED');
        const submitted = activeAssignments.filter((a) => a.STATUS === 'SUBMITTED');
        const submittedIds = submitted.map((a) => a.ASSIGNMENT_ID);

        const answers =
            submittedIds.length > 0
                ? await manager.getRepository(VOICE_ASSIGNMENT_ANSWERS).find({
                      where: { ASSIGNMENT_ID: In(submittedIds), IS_ANSWERED: 1 },
                  })
                : [];

        const questionIds = Array.from(new Set(answers.map((a) => a.QUESTION_ID)));
        const [questions, categories, nineBoxes] = await Promise.all([
            questionIds.length > 0
                ? manager.getRepository(VOICE_QUESTIONS).find({
                      where: { QUESTION_ID: In(questionIds) },
                  })
                : Promise.resolve([]),
            manager.getRepository(VOICE_CATEGORIES).find(),
            manager.getRepository(VOICE_NINE_BOX_CONFIG).find(),
        ]);

        const assignmentMap = new Map<number, VOICE_ASSIGNMENTS>();
        for (const a of submitted) {
            assignmentMap.set(a.ASSIGNMENT_ID, a);
        }
        const questionMap = new Map<number, VOICE_QUESTIONS>();
        for (const q of questions) {
            questionMap.set(q.QUESTION_ID, q);
        }
        const categoryMap = new Map<number, VOICE_CATEGORIES>();
        for (const c of categories) {
            categoryMap.set(c.CATEGORY_ID, c);
        }

        const tierScores: Record<string, number[]> = {
            SELF: [],
            MANAGER: [],
            PEER: [],
            SUBORDINATE: [],
        };
        const factorBuckets = new Map<
            number,
            { SELF: number[]; MANAGER: number[]; PEER: number[]; SUBORDINATE: number[]; ALL: number[] }
        >();

        for (const ans of answers) {
            const asgn = assignmentMap.get(ans.ASSIGNMENT_ID);
            if (!asgn) continue;

            const aad = `${periodId}|${ans.ASSIGNMENT_ID}|${ans.QUESTION_ID}`;
            const score = this.decryptNumber(ans.SCORE_VALUE_ENC, aad);
            if (score === null || score <= 0) continue;

            if (tierScores[asgn.EVALUATOR_TYPE]) {
                tierScores[asgn.EVALUATOR_TYPE].push(score);
            }

            const q = questionMap.get(ans.QUESTION_ID);
            if (q) {
                const rootCat = this.resolveRootCategory(q.CATEGORY_ID, categoryMap);
                const rootId = rootCat?.CATEGORY_ID ?? q.CATEGORY_ID;
                const targetCategoryIds =
                    q.CATEGORY_ID !== rootId ? [rootId, q.CATEGORY_ID] : [rootId];

                for (const targetCatId of targetCategoryIds) {
                    const bucket = factorBuckets.get(targetCatId) ?? {
                        SELF: [],
                        MANAGER: [],
                        PEER: [],
                        SUBORDINATE: [],
                        ALL: [],
                    };
                    if (bucket[asgn.EVALUATOR_TYPE as keyof typeof bucket]) {
                        (bucket[asgn.EVALUATOR_TYPE as keyof typeof bucket] as number[]).push(
                            score,
                        );
                    }
                    bucket.ALL.push(score);
                    factorBuckets.set(targetCatId, bucket);
                }
            }
        }

        const selfAvg = this.averageNumbers(tierScores.SELF);
        const managerAvg = this.averageNumbers(tierScores.MANAGER);
        const peerAvg = this.averageNumbers(tierScores.PEER);
        const subAvg = this.averageNumbers(tierScores.SUBORDINATE);
        const allValid = [
            ...tierScores.SELF,
            ...tierScores.MANAGER,
            ...tierScores.PEER,
            ...tierScores.SUBORDINATE,
        ];
        const overallAvg = this.averageNumbers(allValid);
        const potentialPct =
            overallAvg !== null ? this.round2((overallAvg / 4) * 100) : null;

        const evalStatus =
            activeAssignments.length > 0 && submitted.length === activeAssignments.length
                ? 'COMPLETED'
                : submitted.length > 0
                  ? 'IN_PROGRESS'
                  : 'PENDING';

        const resultRepo = manager.getRepository(VOICE_EVALUATION_RESULTS);
        let result = await resultRepo.findOne({
            where: { PERIOD_ID: periodId, EVALUATEE_ID: evaluateeId },
        });

        const existingPerfScore = result
            ? this.decryptNumber(result.PERFORMANCE_SCORE_ENC)
            : null;
        const nineBoxGroup = this.resolveNineBoxGroup(
            potentialPct,
            existingPerfScore,
            nineBoxes,
        );

        if (!result) {
            result = resultRepo.create({
                PERIOD_ID: periodId,
                EVALUATEE_ID: evaluateeId,
                EMPNO_HASH: evaluatee.EMPNO_HASH,
                EMPNO_ENC: evaluatee.EMPNO_ENC,
                CREATED_BY: actor,
                CREATED_AT: now,
            });
        }

        result.POTENTIAL_PERCENT_ENC = (
            potentialPct !== null ? encryptVoiceValue(String(potentialPct)) : null
        ) as any;
        result.NINE_BOX_GROUP = (nineBoxGroup ?? result.NINE_BOX_GROUP ?? null) as any;
        result.SELF_AVG_SCORE_ENC = (
            selfAvg !== null ? encryptVoiceValue(String(selfAvg)) : null
        ) as any;
        result.MANAGER_AVG_SCORE_ENC = (
            managerAvg !== null ? encryptVoiceValue(String(managerAvg)) : null
        ) as any;
        result.PEER_AVG_SCORE_ENC = (
            peerAvg !== null ? encryptVoiceValue(String(peerAvg)) : null
        ) as any;
        result.SUB_AVG_SCORE_ENC = (
            subAvg !== null ? encryptVoiceValue(String(subAvg)) : null
        ) as any;
        result.OVERALL_AVG_SCORE_ENC = (
            overallAvg !== null ? encryptVoiceValue(String(overallAvg)) : null
        ) as any;
        result.EVALUATION_STATUS = evalStatus;
        result.CALCULATED_AT = now;
        result.UPDATED_BY = actor;
        result.UPDATED_AT = now;

        const savedResult = await resultRepo.save(result);

        const factorRepo = manager.getRepository(VOICE_RESULT_FACTORS);
        const existingFactors = await factorRepo.find({
            where: { RESULT_ID: savedResult.RESULT_ID },
        });
        const existingFactorMap = new Map<number, VOICE_RESULT_FACTORS>();
        for (const ef of existingFactors) {
            existingFactorMap.set(ef.CATEGORY_ID, ef);
        }

        for (const [catId, bucket] of factorBuckets.entries()) {
            const fOverall = this.averageNumbers(bucket.ALL);
            const fPct = fOverall !== null ? this.round2((fOverall / 4) * 100) : null;
            const fSelf = this.averageNumbers(bucket.SELF);
            const fMgr = this.averageNumbers(bucket.MANAGER);
            const fPeer = this.averageNumbers(bucket.PEER);
            const fSub = this.averageNumbers(bucket.SUBORDINATE);

            let rf = existingFactorMap.get(catId);
            if (!rf) {
                rf = factorRepo.create({
                    RESULT_ID: savedResult.RESULT_ID,
                    CATEGORY_ID: catId,
                    CREATED_AT: now,
                });
            }
            rf.OVERALL_SCORE_ENC = (
                fOverall !== null ? encryptVoiceValue(String(fOverall)) : null
            ) as any;
            rf.POTENTIAL_PCT_ENC = (
                fPct !== null ? encryptVoiceValue(String(fPct)) : null
            ) as any;
            rf.SELF_SCORE_ENC = (
                fSelf !== null ? encryptVoiceValue(String(fSelf)) : null
            ) as any;
            rf.MANAGER_SCORE_ENC = (
                fMgr !== null ? encryptVoiceValue(String(fMgr)) : null
            ) as any;
            rf.PEER_SCORE_ENC = (
                fPeer !== null ? encryptVoiceValue(String(fPeer)) : null
            ) as any;
            rf.SUB_SCORE_ENC = (
                fSub !== null ? encryptVoiceValue(String(fSub)) : null
            ) as any;
            rf.UPDATED_AT = now;

            await factorRepo.save(rf);
        }
    }

    resolveNineBoxGroup(
        potentialPct: number | null,
        performanceScore: number | null,
        configs: VOICE_NINE_BOX_CONFIG[],
    ): number | null {
        if (potentialPct === null || performanceScore === null || configs.length === 0) {
            return null;
        }
        const matched = configs.find(
            (c) =>
                potentialPct >= Number(c.MIN_POTENTIAL_PCT) &&
                potentialPct <= Number(c.MAX_POTENTIAL_PCT) &&
                performanceScore >= Number(c.MIN_PERFORMANCE_SCORE) &&
                performanceScore <= Number(c.MAX_PERFORMANCE_SCORE),
        );
        return matched ? matched.BOX_GROUP : null;
    }

    buildCategoryBreadcrumb(
        categoryId: number,
        categoryMap: Map<number, VOICE_CATEGORIES>,
    ): CategoryBreadcrumbItem[] {
        const trail: CategoryBreadcrumbItem[] = [];
        const visited = new Set<number>();
        let currentId: number | null | undefined = categoryId;

        while (currentId && !visited.has(currentId)) {
            visited.add(currentId);
            const cat = categoryMap.get(currentId);
            if (!cat) break;
            trail.unshift({
                id: cat.CATEGORY_ID,
                code: cat.CATEGORY_CODE || '',
                name: cat.NAME_TH || cat.NAME_EN || cat.CATEGORY_CODE,
                ...(cat.NAME_EN ? { name_en: cat.NAME_EN } : {}),
                ...(cat.DESCRIPTION_TH ? { description: cat.DESCRIPTION_TH } : {}),
                ...(cat.DESCRIPTION_EN ? { description_en: cat.DESCRIPTION_EN } : {}),
            });
            currentId = cat.PARENT_ID;
        }

        return trail;
    }

    resolveRootCategory(
        categoryId: number,
        categoryMap: Map<number, VOICE_CATEGORIES>,
    ): VOICE_CATEGORIES | null {
        const visited = new Set<number>();
        let current = categoryMap.get(categoryId) ?? null;

        while (current && current.PARENT_ID && !visited.has(current.CATEGORY_ID)) {
            visited.add(current.CATEGORY_ID);
            const parent = categoryMap.get(current.PARENT_ID);
            if (!parent) break;
            current = parent;
        }

        return current;
    }

    getCategoryDisplayName(category: VOICE_CATEGORIES): string {
        return category.NAME_EN || category.NAME_TH || category.CATEGORY_CODE || String(category.CATEGORY_ID);
    }

    decryptTierScores(
        source?: Pick<
            VOICE_EVALUATION_RESULTS,
            | 'SELF_AVG_SCORE_ENC'
            | 'MANAGER_AVG_SCORE_ENC'
            | 'PEER_AVG_SCORE_ENC'
            | 'SUB_AVG_SCORE_ENC'
        > | null,
    ): DecryptedTierScores {
        return {
            SELF: this.decryptNumber(source?.SELF_AVG_SCORE_ENC),
            MANAGER: this.decryptNumber(source?.MANAGER_AVG_SCORE_ENC),
            PEER: this.decryptNumber(source?.PEER_AVG_SCORE_ENC),
            SUBORDINATE: this.decryptNumber(source?.SUB_AVG_SCORE_ENC),
        };
    }

    buildCompetencyScoresFromFactors(
        factors: VOICE_RESULT_FACTORS[],
        categories: VOICE_CATEGORIES[],
        categoryMap?: Map<number, VOICE_CATEGORIES>,
    ): CompetencyFactorItem[] {
        if (factors.length === 0) {
            return [];
        }

        const catMap =
            categoryMap ?? new Map<number, VOICE_CATEGORIES>(categories.map((c) => [c.CATEGORY_ID, c]));
        const factorByCategoryId = new Map<number, VOICE_RESULT_FACTORS>();
        const rootCategoryIds = new Set<number>();

        for (const rf of factors) {
            factorByCategoryId.set(rf.CATEGORY_ID, rf);
            const rootCat = this.resolveRootCategory(rf.CATEGORY_ID, catMap);
            if (rootCat) {
                rootCategoryIds.add(rootCat.CATEGORY_ID);
            }
        }

        const childrenByParent = new Map<number, VOICE_CATEGORIES[]>();
        for (const cat of categories) {
            if (cat.PARENT_ID) {
                const list = childrenByParent.get(cat.PARENT_ID) ?? [];
                list.push(cat);
                childrenByParent.set(cat.PARENT_ID, list);
            }
        }

        const competencyScores: CompetencyFactorItem[] = [];
        for (const cat of categories) {
            if (!rootCategoryIds.has(cat.CATEGORY_ID)) continue;

            const rootFactor = factorByCategoryId.get(cat.CATEGORY_ID);
            const childCats = childrenByParent.get(cat.CATEGORY_ID) ?? [];
            const subfactors = childCats
                .filter((child) => factorByCategoryId.has(child.CATEGORY_ID))
                .map((child) => ({
                    name: this.getCategoryDisplayName(child),
                    score: this.decryptNumber(
                        factorByCategoryId.get(child.CATEGORY_ID)?.OVERALL_SCORE_ENC,
                    ),
                }));

            competencyScores.push({
                code: cat.CATEGORY_CODE || String(cat.CATEGORY_ID),
                name: this.getCategoryDisplayName(cat),
                score: this.decryptNumber(rootFactor?.OVERALL_SCORE_ENC),
                tiers: {
                    SELF: this.decryptNumber(rootFactor?.SELF_SCORE_ENC),
                    MANAGER: this.decryptNumber(rootFactor?.MANAGER_SCORE_ENC),
                    PEER: this.decryptNumber(rootFactor?.PEER_SCORE_ENC),
                    SUBORDINATE: this.decryptNumber(rootFactor?.SUB_SCORE_ENC),
                },
                subfactors,
            });
        }

        return competencyScores;
    }

    decryptNumber(value: string | null | undefined, aad?: string): number | null {
        const raw = decryptVoiceValue(value, aad);
        if (raw === null || raw === '') return null;
        const num = Number(raw);
        return Number.isNaN(num) ? null : num;
    }

    averageNumbers(values: number[]): number | null {
        if (values.length === 0) return null;
        const sum = values.reduce((acc, v) => acc + v, 0);
        return this.round2(sum / values.length);
    }

    round2(value: number): number {
        return Math.round(value * 100) / 100;
    }

    formatDateTime(date: Date | string | null | undefined): string | null {
        if (!date) return null;
        const d = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(d.getTime())) return null;
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }
}
