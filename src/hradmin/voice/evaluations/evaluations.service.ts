import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';

import { VOICE_ASSIGNMENTS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENTS.entity';
import { VOICE_ASSIGNMENT_ANSWERS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENT_ANSWERS.entity';
import { VOICE_AUDIT_LOGS } from 'src/common/Entities/hradmin/table/VOICE_AUDIT_LOGS.entity';
import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';
import { VOICE_EVALUATION_PERIODS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_PERIODS.entity';
import { VOICE_EVALUATION_RESULTS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_RESULTS.entity';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_NINE_BOX_CONFIG } from 'src/common/Entities/hradmin/table/VOICE_NINE_BOX_CONFIG.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';
import { VOICE_QUESTION_SCALES } from 'src/common/Entities/hradmin/table/VOICE_QUESTION_SCALES.entity';
import { VOICE_RESULT_FACTORS } from 'src/common/Entities/hradmin/table/VOICE_RESULT_FACTORS.entity';

import { formatDate } from 'src/common/utils/dayjs.utils';

import { VoiceAuditContext, writeVoiceAuditLog } from '../shared/voice-audit.util';
import { DatabaseService } from 'src/hradmin/masterkey/database.service';
import {
    decryptVoiceValue,
    encryptVoiceValue,
    hashVoiceValue,
    normalizeEmpno,
} from '../shared/voice-crypto.util';
import {
    VoiceEmployeeInfo,
    VoiceEmployeeLookupService,
} from '../shared/voice-employee-lookup.service';
import { VoiceScoringService } from '../shared/voice-scoring.service';
import {
    AdminEvaluationAnswerItemDto,
    AdminEvaluationDetailDto,
    AdminEvaluationListItemDto,
    AdminEvaluationQuestionDto,
    CompetencyScoreDto,
    EvaluationPersonDto,
    GetOverviewResultsQueryDto,
    MyAssignmentDetailDto,
    MyAssignmentListItemDto,
    OverviewResultDto,
    OverviewResultListItemDto,
    QuestionBreakdownDto,
    SaveAdminEvaluationResponseDto,
    SaveAdminEvaluationResultDto,
    SaveEvaluationResponseDto,
    SaveMyAssignmentResultDto,
} from './dto/evaluations.dto';

export const VOICE_EVALUATION_ENTITIES = [
    VOICE_EVALUATION_PERIODS,
    VOICE_PERIOD_EVALUATEES,
    VOICE_ASSIGNMENTS,
    VOICE_ASSIGNMENT_ANSWERS,
    VOICE_EVALUATION_RESULTS,
    VOICE_RESULT_FACTORS,
    VOICE_NINE_BOX_CONFIG,
    VOICE_CATEGORIES,
    VOICE_QUESTIONS,
    VOICE_QUESTION_SCALES,
    VOICE_FORM_ITEMS,
    VOICE_AUDIT_LOGS,
];

const EVALUATOR_ROLE_ORDER: Record<string, number> = {
    SELF: 0,
    MANAGER: 1,
    PEER: 2,
    SUBORDINATE: 3,
};

@Injectable()
export class EvaluationsService {
    constructor(
        private readonly dbService: DatabaseService,
        private readonly employeeLookup: VoiceEmployeeLookupService,
        private readonly scoring: VoiceScoringService,
    ) {}

    private async ensurePeriodExists(
        ds: DataSource,
        periodId: number,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const period = await ds.getRepository(VOICE_EVALUATION_PERIODS).findOne({
            where: { PERIOD_ID: periodId },
        });
        if (!period) {
            throw new NotFoundException(`Evaluation period ${periodId} not found`);
        }
        return period;
    }

    private decryptEmpno(encrypted?: string | null): string {
        return normalizeEmpno(decryptVoiceValue(encrypted) ?? '');
    }

    private decryptDeclineReason(assignment: VOICE_ASSIGNMENTS): string {
        if (!assignment.DECLINE_REASON_ENC) {
            return '';
        }
        const aad = `${assignment.PERIOD_ID}|${assignment.ASSIGNMENT_ID}`;
        return decryptVoiceValue(assignment.DECLINE_REASON_ENC, aad) ?? '';
    }

    private lookupAssignmentUsers(
        assignments: VOICE_ASSIGNMENTS[],
        extraEmpnos: string[] = [],
    ): Promise<Map<string, VoiceEmployeeInfo>> {
        const empnos = [
            ...assignments.flatMap((a) => [
                this.decryptEmpno(a.EVALUATOR_EMPNO_ENC),
                this.decryptEmpno(a.TARGET_EMPNO_ENC),
            ]),
            ...extraEmpnos,
        ].filter(Boolean);
        return this.employeeLookup.lookupByEmpnos(empnos);
    }

    private buildTargetInfo(
        assignment: VOICE_ASSIGNMENTS,
        evaluatee: VOICE_PERIOD_EVALUATEES | null | undefined,
        userMap: Map<string, VoiceEmployeeInfo>,
    ): EvaluationPersonDto {
        const targetEmpno = this.decryptEmpno(assignment.TARGET_EMPNO_ENC);
        const targetUser = userMap.get(targetEmpno);

        return {
            empno: targetEmpno,
            name:
                decryptVoiceValue(evaluatee?.SNAPSHOT_EMP_NAME_ENC) ||
                targetUser?.name ||
                targetEmpno,
            position: evaluatee?.SNAPSHOT_POS_NAME || targetUser?.position || '',
            department:
                evaluatee?.SNAPSHOT_DEPT_NAME ||
                evaluatee?.SNAPSHOT_SEC_NAME ||
                evaluatee?.SNAPSHOT_DIV_NAME ||
                targetUser?.department ||
                '',
        };
    }

    private buildAdminEvaluationBase(
        assignment: VOICE_ASSIGNMENTS,
        evaluatee: VOICE_PERIOD_EVALUATEES | null | undefined,
        userMap: Map<string, VoiceEmployeeInfo>,
    ) {
        const evalEmpno = this.decryptEmpno(assignment.EVALUATOR_EMPNO_ENC);
        const evalUser = userMap.get(evalEmpno);

        return {
            id: assignment.ASSIGNMENT_ID,
            evaluator_type: assignment.EVALUATOR_TYPE,
            evaluation_type: assignment.EVALUATION_TYPE,
            status: assignment.STATUS,
            allow_admin_editing: Number(assignment.ALLOW_ADMIN_EDITING) === 1,
            submitted_via: assignment.SUBMITTED_VIA ?? null,
            decline_reason: this.decryptDeclineReason(assignment),
            declined_at: this.scoring.formatDateTime(assignment.DECLINED_AT),
            updated_at: this.scoring.formatDateTime(assignment.UPDATED_AT),
            evaluator: {
                empno: evalEmpno,
                name: evalUser?.name || evalEmpno,
                department: evalUser?.department || '',
            },
            evaluatorPosition: evalUser?.position || '',
            target: this.buildTargetInfo(assignment, evaluatee, userMap),
        };
    }

    private async countQuestionsAndAnswers(
        ds: DataSource,
        assignments: VOICE_ASSIGNMENTS[],
    ): Promise<{
        questionCountByForm: Map<number, number>;
        answeredCountByAssignment: Map<number, number>;
    }> {
        const formIds = Array.from(
            new Set(
                assignments
                    .map((a) => a.FORM_ID)
                    .filter((id): id is number => id !== null && id !== undefined),
            ),
        );
        const assignmentIds = assignments.map((a) => a.ASSIGNMENT_ID);

        const [formItems, answers] = await Promise.all([
            formIds.length > 0
                ? ds.getRepository(VOICE_FORM_ITEMS).find({
                      where: { FORM_ID: In(formIds) },
                  })
                : Promise.resolve([]),
            assignmentIds.length > 0
                ? ds.getRepository(VOICE_ASSIGNMENT_ANSWERS).find({
                      where: { ASSIGNMENT_ID: In(assignmentIds), IS_ANSWERED: 1 },
                  })
                : Promise.resolve([]),
        ]);

        const questionCountByForm = new Map<number, number>();
        for (const item of formItems) {
            questionCountByForm.set(item.FORM_ID, (questionCountByForm.get(item.FORM_ID) ?? 0) + 1);
        }

        const answeredCountByAssignment = new Map<number, number>();
        for (const ans of answers) {
            answeredCountByAssignment.set(
                ans.ASSIGNMENT_ID,
                (answeredCountByAssignment.get(ans.ASSIGNMENT_ID) ?? 0) + 1,
            );
        }

        return { questionCountByForm, answeredCountByAssignment };
    }

    private async loadFormQuestionsAndAnswers(
        ds: DataSource,
        assignment: VOICE_ASSIGNMENTS,
    ): Promise<{
        questions: AdminEvaluationQuestionDto[];
        answers: Record<string, { score: number | null; reason: string }>;
        overallStrength: string;
        overallImprovement: string;
    }> {
        const formItems = assignment.FORM_ID
            ? await ds.getRepository(VOICE_FORM_ITEMS).find({
                  where: { FORM_ID: assignment.FORM_ID },
                  order: { SORT_ORDER: 'ASC', FORM_ITEM_ID: 'ASC' },
              })
            : [];

        const questionIds = formItems.map((fi) => fi.QUESTION_ID);
        const [questions, scales, categories, existingAnswers] = await Promise.all([
            questionIds.length > 0
                ? ds.getRepository(VOICE_QUESTIONS).find({
                      where: { QUESTION_ID: In(questionIds) },
                  })
                : Promise.resolve([]),
            questionIds.length > 0
                ? ds.getRepository(VOICE_QUESTION_SCALES).find({
                      where: { QUESTION_ID: In(questionIds) },
                      order: { SCORE_VALUE: 'ASC' },
                  })
                : Promise.resolve([]),
            ds.getRepository(VOICE_CATEGORIES).find(),
            ds.getRepository(VOICE_ASSIGNMENT_ANSWERS).find({
                where: { ASSIGNMENT_ID: assignment.ASSIGNMENT_ID },
            }),
        ]);

        const questionMap = new Map(questions.map((q) => [q.QUESTION_ID, q]));
        const categoryMap = new Map(categories.map((c) => [c.CATEGORY_ID, c]));
        const scalesByQuestion = new Map<number, VOICE_QUESTION_SCALES[]>();
        for (const s of scales) {
            const list = scalesByQuestion.get(s.QUESTION_ID) ?? [];
            list.push(s);
            scalesByQuestion.set(s.QUESTION_ID, list);
        }

        const questionDtos: AdminEvaluationQuestionDto[] = formItems
            .map((fi) => {
                const q = questionMap.get(fi.QUESTION_ID);
                if (!q) return null;
                const qScales = (scalesByQuestion.get(q.QUESTION_ID) ?? []).map((s) => ({
                    score: Number(s.SCORE_VALUE),
                    label: s.LABEL_TH || s.LABEL_EN || String(s.SCORE_VALUE),
                    ...(s.LABEL_EN ? { label_en: s.LABEL_EN } : {}),
                    is_enabled: Number(s.IS_ENABLED) === 1,
                    require_reason: Number(s.REQUIRE_REASON) === 1,
                }));

                return {
                    id: q.QUESTION_ID,
                    question_text: q.QUESTION_TEXT_TH || q.QUESTION_TEXT_EN || '',
                    ...(q.QUESTION_TEXT_EN ? { question_text_en: q.QUESTION_TEXT_EN } : {}),
                    description: q.DESCRIPTION_TH || q.DESCRIPTION_EN || '',
                    ...(q.DESCRIPTION_EN ? { description_en: q.DESCRIPTION_EN } : {}),
                    is_required: Number(fi.IS_REQUIRED) === 1,
                    category_breadcrumb: this.scoring.buildCategoryBreadcrumb(
                        q.CATEGORY_ID,
                        categoryMap,
                    ),
                    scales: qScales,
                };
            })
            .filter((item): item is AdminEvaluationQuestionDto => item !== null);

        const answersMap: Record<string, { score: number | null; reason: string }> = {};
        for (const ans of existingAnswers) {
            const aad = `${assignment.PERIOD_ID}|${assignment.ASSIGNMENT_ID}|${ans.QUESTION_ID}`;
            const rawScore = decryptVoiceValue(ans.SCORE_VALUE_ENC, aad);
            const parsedScore =
                rawScore !== null && rawScore !== '' && !Number.isNaN(Number(rawScore))
                    ? Number(rawScore)
                    : null;
            answersMap[String(ans.QUESTION_ID)] = {
                score: parsedScore,
                reason: decryptVoiceValue(ans.REASON_TEXT_ENC, aad) ?? '',
            };
        }

        const assignmentAad = `${assignment.PERIOD_ID}|${assignment.ASSIGNMENT_ID}`;
        return {
            questions: questionDtos,
            answers: answersMap,
            overallStrength:
                decryptVoiceValue(assignment.OVERALL_STRENGTH_ENC, assignmentAad) ?? '',
            overallImprovement:
                decryptVoiceValue(assignment.OVERALL_IMPROVEMENT_ENC, assignmentAad) ?? '',
        };
    }

    private async validateAndUpsertAnswers(
        manager: EntityManager,
        assignment: VOICE_ASSIGNMENTS,
        status: 'DRAFT' | 'SUBMITTED',
        incomingAnswers: Record<string, AdminEvaluationAnswerItemDto>,
        now: Date,
    ): Promise<{ questionCount: number; answeredCount: number }> {
        const formItems = assignment.FORM_ID
            ? await manager.getRepository(VOICE_FORM_ITEMS).find({
                  where: { FORM_ID: assignment.FORM_ID },
              })
            : [];

        const formItemMap = new Map(formItems.map((fi) => [fi.QUESTION_ID, fi]));
        const questionIds = formItems.map((fi) => fi.QUESTION_ID);
        const scales =
            questionIds.length > 0
                ? await manager.getRepository(VOICE_QUESTION_SCALES).find({
                      where: { QUESTION_ID: In(questionIds) },
                  })
                : [];

        const enabledScalesByQuestion = new Map<number, Map<number, VOICE_QUESTION_SCALES>>();
        for (const s of scales) {
            if (Number(s.IS_ENABLED) !== 1) continue;
            const qMap =
                enabledScalesByQuestion.get(s.QUESTION_ID) ??
                new Map<number, VOICE_QUESTION_SCALES>();
            qMap.set(Number(s.SCORE_VALUE), s);
            enabledScalesByQuestion.set(s.QUESTION_ID, qMap);
        }

        for (const [qIdStr, answer] of Object.entries(incomingAnswers)) {
            const qId = Number(qIdStr);
            if (!Number.isInteger(qId) || !formItemMap.has(qId)) {
                throw new BadRequestException(
                    `Question ID ${qIdStr} does not belong to this evaluation form`,
                );
            }

            const score = answer?.score;
            if (score !== null && score !== undefined) {
                const enabledScales = enabledScalesByQuestion.get(qId);
                if (!enabledScales || !enabledScales.has(Number(score))) {
                    throw new UnprocessableEntityException(
                        `Score ${score} is not an enabled scale for question ${qId}`,
                    );
                }
            }
        }

        if (status === 'SUBMITTED') {
            for (const fi of formItems) {
                const ans = incomingAnswers[String(fi.QUESTION_ID)];
                const score = ans?.score;
                if (Number(fi.IS_REQUIRED) === 1 && (score === null || score === undefined)) {
                    throw new UnprocessableEntityException(
                        `Required question ${fi.QUESTION_ID} must be answered before submitting`,
                    );
                }
                if (score !== null && score !== undefined) {
                    const scale = enabledScalesByQuestion.get(fi.QUESTION_ID)?.get(Number(score));
                    if (!scale) {
                        throw new UnprocessableEntityException(
                            `Score ${score} is not an enabled scale for question ${fi.QUESTION_ID}`,
                        );
                    }
                    if (
                        Number(scale.REQUIRE_REASON) === 1 &&
                        (!ans?.reason || ans.reason.trim().length === 0)
                    ) {
                        throw new UnprocessableEntityException(
                            `Reason is required for question ${fi.QUESTION_ID} when selecting score ${score}`,
                        );
                    }
                }
            }
        }

        const answerRepo = manager.getRepository(VOICE_ASSIGNMENT_ANSWERS);
        const existingAnswers = await answerRepo.find({
            where: { ASSIGNMENT_ID: assignment.ASSIGNMENT_ID },
        });
        const existingAnswerMap = new Map(existingAnswers.map((ea) => [ea.QUESTION_ID, ea]));

        for (const [qIdStr, ans] of Object.entries(incomingAnswers)) {
            const qId = Number(qIdStr);
            const aad = `${assignment.PERIOD_ID}|${assignment.ASSIGNMENT_ID}|${qId}`;
            const hasScore = ans?.score !== null && ans?.score !== undefined;
            const scoreEnc = hasScore ? encryptVoiceValue(String(ans.score), aad) : null;
            const reasonText = (ans?.reason ?? '').trim();
            const reasonEnc = reasonText.length > 0 ? encryptVoiceValue(reasonText, aad) : null;

            const existing = existingAnswerMap.get(qId);
            if (existing) {
                existing.IS_ANSWERED = hasScore ? 1 : 0;
                existing.SCORE_VALUE_ENC = scoreEnc as any;
                existing.REASON_TEXT_ENC = reasonEnc as any;
                existing.UPDATED_AT = now;
                await answerRepo.save(existing);
            } else {
                const created = answerRepo.create({
                    ASSIGNMENT_ID: assignment.ASSIGNMENT_ID,
                    QUESTION_ID: qId,
                    IS_ANSWERED: hasScore ? 1 : 0,
                    SCORE_VALUE_ENC: scoreEnc as any,
                    REASON_TEXT_ENC: reasonEnc as any,
                    CREATED_AT: now,
                    UPDATED_AT: now,
                });
                await answerRepo.save(created);
            }
        }

        const answeredCount = await answerRepo.count({
            where: { ASSIGNMENT_ID: assignment.ASSIGNMENT_ID, IS_ANSWERED: 1 },
        });

        return { questionCount: formItems.length, answeredCount };
    }

    private encryptOverallComments(
        assignment: VOICE_ASSIGNMENTS,
        overallStrength?: string | null,
        overallImprovement?: string | null,
    ): void {
        const assignmentAad = `${assignment.PERIOD_ID}|${assignment.ASSIGNMENT_ID}`;
        if (overallStrength !== undefined) {
            const text = (overallStrength ?? '').trim();
            assignment.OVERALL_STRENGTH_ENC = (
                text.length > 0 ? encryptVoiceValue(text, assignmentAad) : null
            ) as any;
        }
        if (overallImprovement !== undefined) {
            const text = (overallImprovement ?? '').trim();
            assignment.OVERALL_IMPROVEMENT_ENC = (
                text.length > 0 ? encryptVoiceValue(text, assignmentAad) : null
            ) as any;
        }
    }

    private assertAssignmentOwner(assignment: VOICE_ASSIGNMENTS, authEmpno: string): void {
        const evaluatorHash = hashVoiceValue(normalizeEmpno(authEmpno));
        if (assignment.EVALUATOR_EMPNO_HASH !== evaluatorHash) {
            throw new ForbiddenException('You do not have permission to access this assignment');
        }
    }

    private assertPeriodOpenForEvaluator(period: VOICE_EVALUATION_PERIODS, now: Date): void {
        if (period.STATUS !== 'ACTIVE') {
            throw new ConflictException(
                'Cannot save response because the evaluation period is not active',
            );
        }
        const today = formatDate(now);
        const startDate = formatDate(period.START_DATE);
        const endDate = formatDate(period.END_DATE);
        if ((startDate && today && today < startDate) || (endDate && today && today > endDate)) {
            throw new ConflictException(
                'Cannot save response outside the evaluation period date range',
            );
        }
    }

    async listAdminEvaluations(
        periodId: number,
        credentials: string,
    ): Promise<AdminEvaluationListItemDto[]> {
        return this.dbService.withConnection(
            credentials,
            async ({ hrAdminDataSource: ds }) => {
                await this.ensurePeriodExists(ds, periodId);

                const assignments = await ds.getRepository(VOICE_ASSIGNMENTS).find({
                    where: { PERIOD_ID: periodId },
                    order: { ASSIGNMENT_ID: 'ASC' },
                });

                if (assignments.length === 0) {
                    return [];
                }

                const [evaluatees, counts, userMap] = await Promise.all([
                    ds.getRepository(VOICE_PERIOD_EVALUATEES).find({
                        where: { PERIOD_ID: periodId },
                    }),
                    this.countQuestionsAndAnswers(ds, assignments),
                    this.lookupAssignmentUsers(assignments),
                ]);

                const evaluateeMap = new Map(evaluatees.map((ev) => [ev.EVALUATEE_ID, ev]));

                return assignments.map((a) => {
                    const { evaluatorPosition: _, ...base } = this.buildAdminEvaluationBase(
                        a,
                        evaluateeMap.get(a.EVALUATEE_ID),
                        userMap,
                    );
                    return {
                        ...base,
                        question_count: a.FORM_ID
                            ? (counts.questionCountByForm.get(a.FORM_ID) ?? 0)
                            : 0,
                        answered_count: counts.answeredCountByAssignment.get(a.ASSIGNMENT_ID) ?? 0,
                        submitted_at: this.scoring.formatDateTime(a.SUBMITTED_AT),
                    };
                });
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async getAdminEvaluationById(
        recordId: number,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<AdminEvaluationDetailDto> {
        return this.dbService.withConnection(
            credentials,
            async ({ hrAdminDataSource: ds }) => {
                const assignment = await ds.getRepository(VOICE_ASSIGNMENTS).findOne({
                    where: { ASSIGNMENT_ID: recordId },
                });
                if (!assignment) {
                    throw new NotFoundException(`Evaluation record ${recordId} not found`);
                }

                const adminEmpno = assignment.ENTERED_BY_ADMIN_EMPNO
                    ? normalizeEmpno(assignment.ENTERED_BY_ADMIN_EMPNO)
                    : null;

                const [period, evaluatee, formContent, userMap] = await Promise.all([
                    ds.getRepository(VOICE_EVALUATION_PERIODS).findOne({
                        where: { PERIOD_ID: assignment.PERIOD_ID },
                    }),
                    ds.getRepository(VOICE_PERIOD_EVALUATEES).findOne({
                        where: { EVALUATEE_ID: assignment.EVALUATEE_ID },
                    }),
                    this.loadFormQuestionsAndAnswers(ds, assignment),
                    this.lookupAssignmentUsers([assignment], adminEmpno ? [adminEmpno] : []),
                ]);

                await writeVoiceAuditLog(ds.manager, {
                    ACTOR_EMPNO: audit?.actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'VIEW_DETAIL',
                    TARGET_TABLE: 'VOICE_ASSIGNMENTS',
                    TARGET_RECORD_ID: assignment.ASSIGNMENT_ID,
                    PERIOD_ID: assignment.PERIOD_ID,
                    TARGET_EMPNO_HASH: assignment.TARGET_EMPNO_HASH,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Viewed evaluation detail recordId=${assignment.ASSIGNMENT_ID}`,
                });

                const { evaluatorPosition, ...base } = this.buildAdminEvaluationBase(
                    assignment,
                    evaluatee,
                    userMap,
                );
                const adminUser = adminEmpno ? userMap.get(adminEmpno) : undefined;

                return {
                    ...base,
                    evaluator: {
                        ...base.evaluator,
                        position: evaluatorPosition,
                    },
                    admin_note: assignment.ADMIN_NOTE ?? '',
                    overall_strength: formContent.overallStrength,
                    overall_improvement: formContent.overallImprovement,
                    period: {
                        name: period?.PERIOD_NAME ?? '',
                    },
                    entered_by_admin: adminEmpno
                        ? {
                              empno: adminEmpno,
                              name: adminUser?.name || adminEmpno,
                          }
                        : null,
                    questions: formContent.questions,
                    answers: formContent.answers,
                };
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async saveAdminEvaluationResponse(
        recordId: number,
        dto: SaveAdminEvaluationResponseDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<SaveAdminEvaluationResultDto> {
        if (dto.status !== 'DRAFT' && dto.status !== 'SUBMITTED') {
            throw new BadRequestException('status must be either DRAFT or SUBMITTED');
        }

        return this.dbService.withConnection(
            credentials,
            async ({ hrAdminDataSource: ds }) => {
                return ds.transaction(async (manager) => {
                    const assignmentRepo = manager.getRepository(VOICE_ASSIGNMENTS);
                    const assignment = await assignmentRepo.findOne({
                        where: { ASSIGNMENT_ID: recordId },
                    });
                    if (!assignment) {
                        throw new NotFoundException(`Evaluation record ${recordId} not found`);
                    }

                    if (Number(assignment.ALLOW_ADMIN_EDITING) !== 1) {
                        throw new ForbiddenException(
                            'Admin editing is not allowed for this evaluation record',
                        );
                    }

                    const period = await manager.getRepository(VOICE_EVALUATION_PERIODS).findOne({
                        where: { PERIOD_ID: assignment.PERIOD_ID },
                    });
                    if (!period) {
                        throw new NotFoundException(
                            `Evaluation period ${assignment.PERIOD_ID} not found`,
                        );
                    }
                    if (period.STATUS === 'CLOSED') {
                        throw new ConflictException(
                            'Cannot save response because the evaluation period is closed',
                        );
                    }

                    const now = new Date();
                    const { questionCount, answeredCount } = await this.validateAndUpsertAnswers(
                        manager,
                        assignment,
                        dto.status,
                        dto.answers ?? {},
                        now,
                    );

                    const actorEmpno =
                        audit?.actor ||
                        dto.entered_by_admin?.empno ||
                        assignment.ENTERED_BY_ADMIN_EMPNO ||
                        'SYSTEM';

                    assignment.STATUS = dto.status;
                    assignment.SUBMITTED_VIA = 'PAPER_ADMIN';
                    assignment.ENTERED_BY_ADMIN_EMPNO = normalizeEmpno(actorEmpno);
                    assignment.ADMIN_NOTE =
                        dto.admin_note !== undefined
                            ? (dto.admin_note ?? '')
                            : assignment.ADMIN_NOTE;
                    this.encryptOverallComments(
                        assignment,
                        dto.overall_strength,
                        dto.overall_improvement,
                    );
                    if (dto.status === 'SUBMITTED') {
                        assignment.SUBMITTED_AT = now;
                    }
                    assignment.UPDATED_BY = normalizeEmpno(actorEmpno);
                    assignment.UPDATED_AT = now;
                    await assignmentRepo.save(assignment);

                    if (dto.status === 'SUBMITTED') {
                        await this.scoring.recalculateEvaluateeResults(
                            manager,
                            assignment.PERIOD_ID,
                            assignment.EVALUATEE_ID,
                            normalizeEmpno(actorEmpno),
                            now,
                        );
                    }

                    await writeVoiceAuditLog(manager, {
                        ACTOR_EMPNO: normalizeEmpno(actorEmpno),
                        ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                        ACTION_TYPE: 'ADMIN_PAPER_ENTRY',
                        TARGET_TABLE: 'VOICE_ASSIGNMENTS',
                        TARGET_RECORD_ID: assignment.ASSIGNMENT_ID,
                        PERIOD_ID: assignment.PERIOD_ID,
                        TARGET_EMPNO_HASH: assignment.TARGET_EMPNO_HASH,
                        IP_ADDRESS: audit?.ipAddress ?? null,
                        USER_AGENT: audit?.userAgent ?? null,
                        DETAIL_NOTE: `Admin paper entry saved with status=${dto.status}, answered=${answeredCount}/${questionCount}`,
                    });

                    return {
                        id: assignment.ASSIGNMENT_ID,
                        status: assignment.STATUS,
                        submitted_via: assignment.SUBMITTED_VIA,
                        answered_count: answeredCount,
                        question_count: questionCount,
                        updated_at: this.scoring.formatDateTime(now) ?? '',
                    };
                });
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async listMyAssignments(
        periodId: number,
        authEmpno: string,
        requestedEvaluatorEmpno?: string,
    ): Promise<MyAssignmentListItemDto[]> {
        const normalizedAuth = normalizeEmpno(authEmpno);
        if (requestedEvaluatorEmpno && normalizeEmpno(requestedEvaluatorEmpno) !== normalizedAuth) {
            throw new ForbiddenException('evaluator_empno does not match the authenticated user');
        }

        return this.dbService.withSystemConnection(
            async ({ hrAdminDataSource: ds }) => {
                await this.ensurePeriodExists(ds, periodId);

                const evaluatorHash = hashVoiceValue(normalizedAuth);
                const assignments = await ds.getRepository(VOICE_ASSIGNMENTS).find({
                    where: { PERIOD_ID: periodId, EVALUATOR_EMPNO_HASH: evaluatorHash },
                    order: { ASSIGNMENT_ID: 'ASC' },
                });

                if (assignments.length === 0) {
                    return [];
                }

                const evaluateeIds = Array.from(new Set(assignments.map((a) => a.EVALUATEE_ID)));
                const [evaluatees, counts, userMap] = await Promise.all([
                    ds.getRepository(VOICE_PERIOD_EVALUATEES).find({
                        where: { EVALUATEE_ID: In(evaluateeIds) },
                    }),
                    this.countQuestionsAndAnswers(ds, assignments),
                    this.lookupAssignmentUsers(assignments),
                ]);

                const evaluateeMap = new Map(evaluatees.map((ev) => [ev.EVALUATEE_ID, ev]));

                return assignments
                    .map((a): MyAssignmentListItemDto => ({
                        id: a.ASSIGNMENT_ID,
                        period_id: a.PERIOD_ID,
                        evaluator_type: a.EVALUATOR_TYPE,
                        evaluation_type: a.EVALUATION_TYPE,
                        status: a.STATUS,
                        question_count: a.FORM_ID
                            ? (counts.questionCountByForm.get(a.FORM_ID) ?? 0)
                            : 0,
                        answered_count: counts.answeredCountByAssignment.get(a.ASSIGNMENT_ID) ?? 0,
                        submitted_at: this.scoring.formatDateTime(a.SUBMITTED_AT),
                        decline_reason: this.decryptDeclineReason(a),
                        declined_at: this.scoring.formatDateTime(a.DECLINED_AT),
                        updated_at: this.scoring.formatDateTime(a.UPDATED_AT),
                        target: this.buildTargetInfo(a, evaluateeMap.get(a.EVALUATEE_ID), userMap),
                    }))
                    .sort((a, b) => {
                        const roleDiff =
                            (EVALUATOR_ROLE_ORDER[a.evaluator_type] ?? 99) -
                            (EVALUATOR_ROLE_ORDER[b.evaluator_type] ?? 99);
                        if (roleDiff !== 0) return roleDiff;
                        return a.target.name.localeCompare(b.target.name, 'th');
                    });
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async getMyAssignmentById(
        assignmentId: number,
        authEmpno: string,
    ): Promise<MyAssignmentDetailDto> {
        return this.dbService.withSystemConnection(
            async ({ hrAdminDataSource: ds }) => {
                const assignment = await ds.getRepository(VOICE_ASSIGNMENTS).findOne({
                    where: { ASSIGNMENT_ID: assignmentId },
                });
                if (!assignment) {
                    throw new NotFoundException(`Assignment ${assignmentId} not found`);
                }
                this.assertAssignmentOwner(assignment, authEmpno);

                const [period, evaluatee, formContent, userMap] = await Promise.all([
                    ds.getRepository(VOICE_EVALUATION_PERIODS).findOne({
                        where: { PERIOD_ID: assignment.PERIOD_ID },
                    }),
                    ds.getRepository(VOICE_PERIOD_EVALUATEES).findOne({
                        where: { EVALUATEE_ID: assignment.EVALUATEE_ID },
                    }),
                    this.loadFormQuestionsAndAnswers(ds, assignment),
                    this.lookupAssignmentUsers([assignment]),
                ]);

                if (!period) {
                    throw new NotFoundException(
                        `Evaluation period ${assignment.PERIOD_ID} not found`,
                    );
                }

                return {
                    id: assignment.ASSIGNMENT_ID,
                    period_id: assignment.PERIOD_ID,
                    evaluator_type: assignment.EVALUATOR_TYPE,
                    evaluation_type: assignment.EVALUATION_TYPE,
                    status: assignment.STATUS,
                    submitted_at: this.scoring.formatDateTime(assignment.SUBMITTED_AT),
                    decline_reason: this.decryptDeclineReason(assignment),
                    declined_at: this.scoring.formatDateTime(assignment.DECLINED_AT),
                    updated_at: this.scoring.formatDateTime(assignment.UPDATED_AT),
                    period: {
                        id: period.PERIOD_ID,
                        name: period.PERIOD_NAME,
                        start_date: formatDate(period.START_DATE) || null,
                        end_date: formatDate(period.END_DATE) || null,
                        status: period.STATUS,
                        allow_draft: Number(period.ALLOW_DRAFT) === 1,
                        allow_edit_before_close: Number(period.ALLOW_EDIT_BEFORE_CLOSE) === 1,
                    },
                    target: this.buildTargetInfo(assignment, evaluatee, userMap),
                    questions: formContent.questions,
                    answers: formContent.answers,
                    overall_strength: formContent.overallStrength,
                    overall_improvement: formContent.overallImprovement,
                };
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async saveMyAssignmentResponse(
        assignmentId: number,
        dto: SaveEvaluationResponseDto,
        authEmpno: string,
        audit?: VoiceAuditContext,
    ): Promise<SaveMyAssignmentResultDto> {
        if (dto.status !== 'DRAFT' && dto.status !== 'SUBMITTED' && dto.status !== 'DECLINED') {
            throw new BadRequestException('status must be DRAFT, SUBMITTED, or DECLINED');
        }

        const normalizedAuth = normalizeEmpno(authEmpno);

        return this.dbService.withSystemConnection(
            async ({ hrAdminDataSource: ds }) => {
                return ds.transaction(async (manager) => {
            const assignmentRepo = manager.getRepository(VOICE_ASSIGNMENTS);
            const assignment = await assignmentRepo.findOne({
                where: { ASSIGNMENT_ID: assignmentId },
            });
            if (!assignment) {
                throw new NotFoundException(`Assignment ${assignmentId} not found`);
            }
            this.assertAssignmentOwner(assignment, normalizedAuth);

            const period = await manager.getRepository(VOICE_EVALUATION_PERIODS).findOne({
                where: { PERIOD_ID: assignment.PERIOD_ID },
            });
            if (!period) {
                throw new NotFoundException(`Evaluation period ${assignment.PERIOD_ID} not found`);
            }

            const now = new Date();
            this.assertPeriodOpenForEvaluator(period, now);

            if (dto.status === 'DRAFT' && Number(period.ALLOW_DRAFT) !== 1) {
                throw new ForbiddenException(
                    'Saving drafts is not allowed for this evaluation period',
                );
            }
            if (assignment.STATUS === 'SUBMITTED' && Number(period.ALLOW_EDIT_BEFORE_CLOSE) !== 1) {
                throw new ForbiddenException(
                    'Editing after submission is not allowed for this evaluation period',
                );
            }

            if (dto.status === 'DECLINED') {
                if (assignment.EVALUATOR_TYPE !== 'PEER') {
                    throw new ForbiddenException('Only PEER evaluations can be declined');
                }
                const trimmedReason = (dto.decline_reason ?? '').trim();
                if (trimmedReason.length === 0) {
                    throw new UnprocessableEntityException(
                        'decline_reason is required when declining an evaluation',
                    );
                }

                const wasSubmitted = assignment.STATUS === 'SUBMITTED';
                const assignmentAad = `${assignment.PERIOD_ID}|${assignment.ASSIGNMENT_ID}`;
                assignment.STATUS = 'DECLINED';
                assignment.DECLINE_REASON_ENC = encryptVoiceValue(trimmedReason, assignmentAad);
                assignment.DECLINED_AT = now;
                assignment.UPDATED_BY = normalizedAuth;
                assignment.UPDATED_AT = now;
                await assignmentRepo.save(assignment);

                if (wasSubmitted) {
                    await this.scoring.recalculateEvaluateeResults(
                        manager,
                        assignment.PERIOD_ID,
                        assignment.EVALUATEE_ID,
                        normalizedAuth,
                        now,
                    );
                }

                const [questionCount, answeredCount] = await Promise.all([
                    assignment.FORM_ID
                        ? manager.getRepository(VOICE_FORM_ITEMS).count({
                              where: { FORM_ID: assignment.FORM_ID },
                          })
                        : Promise.resolve(0),
                    manager.getRepository(VOICE_ASSIGNMENT_ANSWERS).count({
                        where: { ASSIGNMENT_ID: assignment.ASSIGNMENT_ID, IS_ANSWERED: 1 },
                    }),
                ]);

                await writeVoiceAuditLog(manager, {
                    ACTOR_EMPNO: normalizedAuth,
                    ACTOR_ROLE: 'EVALUATOR',
                    ACTION_TYPE: 'DECLINE_EVAL',
                    TARGET_TABLE: 'VOICE_ASSIGNMENTS',
                    TARGET_RECORD_ID: assignment.ASSIGNMENT_ID,
                    PERIOD_ID: assignment.PERIOD_ID,
                    TARGET_EMPNO_HASH: assignment.TARGET_EMPNO_HASH,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: 'Peer evaluator declined assignment',
                });

                return {
                    id: assignment.ASSIGNMENT_ID,
                    status: assignment.STATUS,
                    submitted_via: assignment.SUBMITTED_VIA ?? 'ONLINE',
                    submitted_at: this.scoring.formatDateTime(assignment.SUBMITTED_AT),
                    declined_at: this.scoring.formatDateTime(now),
                    updated_at: this.scoring.formatDateTime(now) ?? '',
                    answered_count: answeredCount,
                    question_count: questionCount,
                };
            }

            const { questionCount, answeredCount } = await this.validateAndUpsertAnswers(
                manager,
                assignment,
                dto.status,
                dto.answers ?? {},
                now,
            );

            assignment.STATUS = dto.status;
            assignment.SUBMITTED_VIA = 'ONLINE';
            assignment.DECLINE_REASON_ENC = null as any;
            assignment.DECLINED_AT = null as any;
            this.encryptOverallComments(assignment, dto.overall_strength, dto.overall_improvement);
            if (dto.status === 'SUBMITTED') {
                assignment.SUBMITTED_AT = now;
            }
            assignment.UPDATED_BY = normalizedAuth;
            assignment.UPDATED_AT = now;
            await assignmentRepo.save(assignment);

            if (dto.status === 'SUBMITTED') {
                await this.scoring.recalculateEvaluateeResults(
                    manager,
                    assignment.PERIOD_ID,
                    assignment.EVALUATEE_ID,
                    normalizedAuth,
                    now,
                );
            }

            await writeVoiceAuditLog(manager, {
                ACTOR_EMPNO: normalizedAuth,
                ACTOR_ROLE: 'EVALUATOR',
                ACTION_TYPE: dto.status === 'SUBMITTED' ? 'SUBMIT_EVAL' : 'SAVE_DRAFT',
                TARGET_TABLE: 'VOICE_ASSIGNMENTS',
                TARGET_RECORD_ID: assignment.ASSIGNMENT_ID,
                PERIOD_ID: assignment.PERIOD_ID,
                TARGET_EMPNO_HASH: assignment.TARGET_EMPNO_HASH,
                IP_ADDRESS: audit?.ipAddress ?? null,
                USER_AGENT: audit?.userAgent ?? null,
                DETAIL_NOTE: `Evaluator saved response with status=${dto.status}, answered=${answeredCount}/${questionCount}`,
            });

            return {
                id: assignment.ASSIGNMENT_ID,
                status: assignment.STATUS,
                submitted_via: assignment.SUBMITTED_VIA,
                submitted_at: this.scoring.formatDateTime(assignment.SUBMITTED_AT),
                declined_at: null,
                updated_at: this.scoring.formatDateTime(now) ?? '',
                answered_count: answeredCount,
                question_count: questionCount,
            };
                });
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async listOverviewResults(
        query: GetOverviewResultsQueryDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<OverviewResultListItemDto[]> {
        const periodId = query.period_id;

        return this.dbService.withConnection(
            credentials,
            async ({ hrAdminDataSource: ds }) => {
                await this.ensurePeriodExists(ds, periodId);

                const evalResults = await ds.getRepository(VOICE_EVALUATION_RESULTS).find({
                    where: { PERIOD_ID: periodId },
                });

                if (evalResults.length === 0) {
                    await writeVoiceAuditLog(ds.manager, {
                        ACTOR_EMPNO: audit?.actor || 'SYSTEM',
                        ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                        ACTION_TYPE: 'VIEW_REPORT',
                        TARGET_TABLE: 'VOICE_EVALUATION_RESULTS',
                        PERIOD_ID: periodId,
                        IP_ADDRESS: audit?.ipAddress ?? null,
                        USER_AGENT: audit?.userAgent ?? null,
                        DETAIL_NOTE: `Viewed 9-box overview results for periodId=${periodId} (count=0)`,
                    });
                    return [];
                }

                const evaluateeIds = Array.from(new Set(evalResults.map((r) => r.EVALUATEE_ID)));
                const resultIds = evalResults.map((r) => r.RESULT_ID);

                const [evaluatees, allFactors, categories, nineBoxConfigs] = await Promise.all([
                    ds.getRepository(VOICE_PERIOD_EVALUATEES).find({
                        where: { EVALUATEE_ID: In(evaluateeIds) },
                    }),
                    ds.getRepository(VOICE_RESULT_FACTORS).find({
                        where: { RESULT_ID: In(resultIds) },
                    }),
                    ds.getRepository(VOICE_CATEGORIES).find({
                        order: { SORT_ORDER: 'ASC', CATEGORY_ID: 'ASC' },
                    }),
                    ds.getRepository(VOICE_NINE_BOX_CONFIG).find(),
                ]);

                const evaluateeMap = new Map<number, VOICE_PERIOD_EVALUATEES>(
                    evaluatees.map((ev) => [ev.EVALUATEE_ID, ev]),
                );
                const categoryMap = new Map<number, VOICE_CATEGORIES>(
                    categories.map((c) => [c.CATEGORY_ID, c]),
                );
                const factorsByResultId = new Map<number, VOICE_RESULT_FACTORS[]>();
                for (const rf of allFactors) {
                    const list = factorsByResultId.get(rf.RESULT_ID) ?? [];
                    list.push(rf);
                    factorsByResultId.set(rf.RESULT_ID, list);
                }

                const empnos = evalResults
                    .map((r) => {
                        const ev = evaluateeMap.get(r.EVALUATEE_ID);
                        return this.decryptEmpno(r.EMPNO_ENC) || this.decryptEmpno(ev?.EMPNO_ENC);
                    })
                    .filter(Boolean);
                const userMap = await this.employeeLookup.lookupByEmpnos(empnos);

                const deptCodeFilter = query.dept_code?.trim().toUpperCase();
                const posCodeFilter = query.pos_code?.trim().toUpperCase();
                const groupFilter = query.group;

                const items: OverviewResultListItemDto[] = [];

                for (const r of evalResults) {
                    const evaluatee = evaluateeMap.get(r.EVALUATEE_ID);
                    const empno =
                        this.decryptEmpno(r.EMPNO_ENC) || this.decryptEmpno(evaluatee?.EMPNO_ENC);
                    const empUser = empno ? userMap.get(empno) : undefined;

                    const deptCode = evaluatee?.SNAPSHOT_DEPT_CODE ?? null;
                    const posCode = evaluatee?.SNAPSHOT_POS_CODE ?? null;

                    if (
                        deptCodeFilter &&
                        (deptCode ?? '').trim().toUpperCase() !== deptCodeFilter
                    ) {
                        continue;
                    }
                    if (posCodeFilter && (posCode ?? '').trim().toUpperCase() !== posCodeFilter) {
                        continue;
                    }

                    const performanceScore =
                        this.scoring.decryptNumber(r.PERFORMANCE_SCORE_ENC) ?? 0;
                    const potentialPercent =
                        this.scoring.decryptNumber(r.POTENTIAL_PERCENT_ENC) ?? 0;
                    const group =
                        r.NINE_BOX_GROUP !== null && r.NINE_BOX_GROUP !== undefined
                            ? Number(r.NINE_BOX_GROUP)
                            : this.scoring.resolveNineBoxGroup(
                                  potentialPercent,
                                  performanceScore,
                                  nineBoxConfigs,
                              );

                    if (groupFilter !== undefined && group !== groupFilter) {
                        continue;
                    }

                    items.push({
                        empno,
                        name:
                            decryptVoiceValue(evaluatee?.SNAPSHOT_EMP_NAME_ENC) ||
                            empUser?.name ||
                            empno,
                        dept_code: deptCode,
                        department:
                            evaluatee?.SNAPSHOT_DEPT_NAME ||
                            evaluatee?.SNAPSHOT_SEC_NAME ||
                            evaluatee?.SNAPSHOT_DIV_NAME ||
                            empUser?.department ||
                            '',
                        pos_code: posCode,
                        position: evaluatee?.SNAPSHOT_POS_NAME || empUser?.position || '',
                        performance_score: performanceScore,
                        potential_percent: potentialPercent,
                        group,
                        status: r.EVALUATION_STATUS || 'PENDING',
                        tier_scores: this.scoring.decryptTierScores(r),
                        competency_scores: this.scoring.buildCompetencyScoresFromFactors(
                            factorsByResultId.get(r.RESULT_ID) ?? [],
                            categories,
                            categoryMap,
                        ),
                    });
                }

                items.sort((a, b) => {
                    const groupA = a.group ?? -1;
                    const groupB = b.group ?? -1;
                    if (groupB !== groupA) {
                        return groupB - groupA;
                    }
                    if (b.performance_score !== a.performance_score) {
                        return b.performance_score - a.performance_score;
                    }
                    return a.empno.localeCompare(b.empno);
                });

                await writeVoiceAuditLog(ds.manager, {
                    ACTOR_EMPNO: audit?.actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'VIEW_REPORT',
                    TARGET_TABLE: 'VOICE_EVALUATION_RESULTS',
                    PERIOD_ID: periodId,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Viewed 9-box overview results for periodId=${periodId} (count=${items.length})`,
                });

                return items;
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }

    async getOverviewResult(
        empno: string,
        periodId: number,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<OverviewResultDto> {
        const normalizedEmpno = normalizeEmpno(empno);
        if (!normalizedEmpno) {
            throw new BadRequestException('empno is required');
        }
        const empnoHash = hashVoiceValue(normalizedEmpno);

        return this.dbService.withConnection(
            credentials,
            async ({ hrAdminDataSource: ds }) => {
                const period = await this.ensurePeriodExists(ds, periodId);

                const evaluatee = await ds.getRepository(VOICE_PERIOD_EVALUATEES).findOne({
                    where: { PERIOD_ID: periodId, EMPNO_HASH: empnoHash },
                });
                if (!evaluatee) {
                    throw new NotFoundException(
                        `Evaluatee ${normalizedEmpno} not found in period ${periodId}`,
                    );
                }

                const [assignments, evalResult, categories, allPeriodResults, nineBoxConfigs] =
                    await Promise.all([
                        ds.getRepository(VOICE_ASSIGNMENTS).find({
                            where: { PERIOD_ID: periodId, EVALUATEE_ID: evaluatee.EVALUATEE_ID },
                            order: { ASSIGNMENT_ID: 'ASC' },
                        }),
                        ds.getRepository(VOICE_EVALUATION_RESULTS).findOne({
                            where: { PERIOD_ID: periodId, EVALUATEE_ID: evaluatee.EVALUATEE_ID },
                        }),
                        ds.getRepository(VOICE_CATEGORIES).find({
                            order: { SORT_ORDER: 'ASC', CATEGORY_ID: 'ASC' },
                        }),
                        ds.getRepository(VOICE_EVALUATION_RESULTS).find({
                            where: { PERIOD_ID: periodId },
                        }),
                        ds.getRepository(VOICE_NINE_BOX_CONFIG).find(),
                    ]);

                const categoryMap = new Map<number, VOICE_CATEGORIES>();
                for (const c of categories) {
                    categoryMap.set(c.CATEGORY_ID, c);
                }

                const assignmentIds = assignments.map((a) => a.ASSIGNMENT_ID);
                const answers =
                    assignmentIds.length > 0
                        ? await ds.getRepository(VOICE_ASSIGNMENT_ANSWERS).find({
                              where: { ASSIGNMENT_ID: In(assignmentIds) },
                          })
                        : [];

                const formIds = Array.from(
                    new Set(
                        assignments
                            .map((a) => a.FORM_ID)
                            .filter((id): id is number => id !== null && id !== undefined),
                    ),
                );
                const formItems =
                    formIds.length > 0
                        ? await ds.getRepository(VOICE_FORM_ITEMS).find({
                              where: { FORM_ID: In(formIds) },
                              order: { SORT_ORDER: 'ASC', FORM_ITEM_ID: 'ASC' },
                          })
                        : [];

                const questionIdSet = new Set<number>([
                    ...formItems.map((fi) => fi.QUESTION_ID),
                    ...answers.map((ans) => ans.QUESTION_ID),
                ]);
                const questionIds = Array.from(questionIdSet);
                const questions =
                    questionIds.length > 0
                        ? await ds.getRepository(VOICE_QUESTIONS).find({
                              where: { QUESTION_ID: In(questionIds) },
                              order: { SORT_ORDER: 'ASC', QUESTION_ID: 'ASC' },
                          })
                        : [];
                const questionMap = new Map<number, VOICE_QUESTIONS>();
                for (const q of questions) {
                    questionMap.set(q.QUESTION_ID, q);
                }

                const allResultIds = allPeriodResults.map((r) => r.RESULT_ID);
                const allOrgFactors =
                    allResultIds.length > 0
                        ? await ds.getRepository(VOICE_RESULT_FACTORS).find({
                              where: { RESULT_ID: In(allResultIds) },
                          })
                        : [];

                const orgAvgByCategory = new Map<number, number | null>();
                const orgScoresByCategory = new Map<number, number[]>();
                for (const rf of allOrgFactors) {
                    const val = this.scoring.decryptNumber(rf.OVERALL_SCORE_ENC);
                    if (val !== null) {
                        const list = orgScoresByCategory.get(rf.CATEGORY_ID) ?? [];
                        list.push(val);
                        orgScoresByCategory.set(rf.CATEGORY_ID, list);
                    }
                }
                for (const [catId, vals] of orgScoresByCategory.entries()) {
                    orgAvgByCategory.set(catId, this.scoring.averageNumbers(vals));
                }

                const managerEmpno = evaluatee.MANAGER_EMPNO_ENC
                    ? normalizeEmpno(decryptVoiceValue(evaluatee.MANAGER_EMPNO_ENC) ?? '')
                    : null;
                const userMap = await this.employeeLookup.lookupByEmpnos(
                    [normalizedEmpno, ...(managerEmpno ? [managerEmpno] : [])].filter(Boolean),
                );
                const empUser = userMap.get(normalizedEmpno);
                const managerUser = managerEmpno ? userMap.get(managerEmpno) : undefined;

                const evaluatorCounts = {
                    SELF: { done: 0, total: 0 },
                    MANAGER: { done: 0, total: 0 },
                    PEER: { done: 0, total: 0 },
                    SUBORDINATE: { done: 0, total: 0 },
                };

                const peerCodes: string[] = [];
                const subordinateCodes: string[] = [];
                const assignmentById = new Map<number, VOICE_ASSIGNMENTS>();
                const anonCodeByAssignment = new Map<number, string>();

                let peerCounter = 1;
                let subCounter = 1;

                for (const a of assignments) {
                    if (a.STATUS === 'DECLINED') continue;
                    assignmentById.set(a.ASSIGNMENT_ID, a);
                    const tier = a.EVALUATOR_TYPE as keyof typeof evaluatorCounts;
                    if (evaluatorCounts[tier]) {
                        evaluatorCounts[tier].total += 1;
                        if (a.STATUS === 'SUBMITTED') {
                            evaluatorCounts[tier].done += 1;
                        }
                    }

                    if (a.EVALUATOR_TYPE === 'PEER') {
                        const code = a.ANONYMOUS_CODE || `P${peerCounter++}`;
                        anonCodeByAssignment.set(a.ASSIGNMENT_ID, code);
                        if (a.STATUS === 'SUBMITTED' && !peerCodes.includes(code)) {
                            peerCodes.push(code);
                        }
                    } else if (a.EVALUATOR_TYPE === 'SUBORDINATE') {
                        const code = a.ANONYMOUS_CODE || `S${subCounter++}`;
                        anonCodeByAssignment.set(a.ASSIGNMENT_ID, code);
                        if (a.STATUS === 'SUBMITTED' && !subordinateCodes.includes(code)) {
                            subordinateCodes.push(code);
                        }
                    } else if (a.EVALUATOR_TYPE === 'SELF') {
                        anonCodeByAssignment.set(a.ASSIGNMENT_ID, 'SELF');
                    } else if (a.EVALUATOR_TYPE === 'MANAGER') {
                        anonCodeByAssignment.set(a.ASSIGNMENT_ID, 'SUPERIOR');
                    }
                }

                const minAnon = Number(period.MIN_ANON_RESPONDENTS ?? 3);
                const showPeers = evaluatorCounts.PEER.done >= minAnon || minAnon <= 0;
                const showSubs = evaluatorCounts.SUBORDINATE.done >= minAnon || minAnon <= 0;

                const submittedAssignmentIds = new Set(
                    assignments.filter((a) => a.STATUS === 'SUBMITTED').map((a) => a.ASSIGNMENT_ID),
                );

                // Decrypt answers for submitted assignments
                const answersByQuestion = new Map<
                    number,
                    Array<{
                        assignment: VOICE_ASSIGNMENTS;
                        code: string;
                        score: number | null;
                        reason: string;
                    }>
                >();

                const tierAllScores: Record<string, number[]> = {
                    SELF: [],
                    MANAGER: [],
                    PEER: [],
                    SUBORDINATE: [],
                };

                const factorTierScores = new Map<
                    number,
                    {
                        SELF: number[];
                        MANAGER: number[];
                        PEER: number[];
                        SUBORDINATE: number[];
                        ALL: number[];
                    }
                >();
                const subfactorScores = new Map<number, number[]>();

                for (const ans of answers) {
                    if (!submittedAssignmentIds.has(ans.ASSIGNMENT_ID)) continue;
                    const assignment = assignmentById.get(ans.ASSIGNMENT_ID);
                    if (!assignment) continue;

                    const aad = `${periodId}|${ans.ASSIGNMENT_ID}|${ans.QUESTION_ID}`;
                    const score = this.scoring.decryptNumber(ans.SCORE_VALUE_ENC, aad);
                    const reason = (decryptVoiceValue(ans.REASON_TEXT_ENC, aad) ?? '').trim();
                    const code =
                        anonCodeByAssignment.get(ans.ASSIGNMENT_ID) ?? assignment.EVALUATOR_TYPE;

                    const qList = answersByQuestion.get(ans.QUESTION_ID) ?? [];
                    qList.push({ assignment, code, score, reason });
                    answersByQuestion.set(ans.QUESTION_ID, qList);

                    if (score !== null && score > 0) {
                        if (tierAllScores[assignment.EVALUATOR_TYPE]) {
                            tierAllScores[assignment.EVALUATOR_TYPE].push(score);
                        }
                        const q = questionMap.get(ans.QUESTION_ID);
                        if (q) {
                            const rootCat = this.scoring.resolveRootCategory(
                                q.CATEGORY_ID,
                                categoryMap,
                            );
                            const rootId = rootCat?.CATEGORY_ID ?? q.CATEGORY_ID;
                            const fBucket = factorTierScores.get(rootId) ?? {
                                SELF: [],
                                MANAGER: [],
                                PEER: [],
                                SUBORDINATE: [],
                                ALL: [],
                            };
                            if (fBucket[assignment.EVALUATOR_TYPE as keyof typeof fBucket]) {
                                (
                                    fBucket[
                                        assignment.EVALUATOR_TYPE as keyof typeof fBucket
                                    ] as number[]
                                ).push(score);
                            }
                            fBucket.ALL.push(score);
                            factorTierScores.set(rootId, fBucket);

                            if (q.CATEGORY_ID !== rootId) {
                                const sfList = subfactorScores.get(q.CATEGORY_ID) ?? [];
                                sfList.push(score);
                                subfactorScores.set(q.CATEGORY_ID, sfList);
                            }
                        }
                    }
                }

                const decryptedTiers = this.scoring.decryptTierScores(evalResult);
                const tierScores = {
                    SELF: decryptedTiers.SELF ?? this.scoring.averageNumbers(tierAllScores.SELF),
                    MANAGER:
                        decryptedTiers.MANAGER ??
                        this.scoring.averageNumbers(tierAllScores.MANAGER),
                    PEER: showPeers
                        ? (decryptedTiers.PEER ?? this.scoring.averageNumbers(tierAllScores.PEER))
                        : null,
                    SUBORDINATE: showSubs
                        ? (decryptedTiers.SUBORDINATE ??
                          this.scoring.averageNumbers(tierAllScores.SUBORDINATE))
                        : null,
                };

                const overallScoresFlat = [
                    ...tierAllScores.SELF,
                    ...tierAllScores.MANAGER,
                    ...(showPeers ? tierAllScores.PEER : []),
                    ...(showSubs ? tierAllScores.SUBORDINATE : []),
                ];
                const computedOverallAvg = this.scoring.averageNumbers(overallScoresFlat);
                const potentialPercent =
                    this.scoring.decryptNumber(evalResult?.POTENTIAL_PERCENT_ENC) ??
                    (computedOverallAvg !== null
                        ? this.scoring.round2((computedOverallAvg / 4) * 100)
                        : null);
                const performanceScore = this.scoring.decryptNumber(
                    evalResult?.PERFORMANCE_SCORE_ENC,
                );

                // Build competency_scores
                const competencyScores: CompetencyScoreDto[] = [];
                for (const [rootCatId, bucket] of factorTierScores.entries()) {
                    const rootCat = categoryMap.get(rootCatId);
                    if (!rootCat) continue;

                    const childCats = categories.filter((c) => c.PARENT_ID === rootCatId);
                    const subfactors = childCats
                        .filter((c) => subfactorScores.has(c.CATEGORY_ID))
                        .map((c) => ({
                            name: this.scoring.getCategoryDisplayName(c),
                            score: this.scoring.averageNumbers(
                                subfactorScores.get(c.CATEGORY_ID) ?? [],
                            ),
                        }));

                    competencyScores.push({
                        code: rootCat.CATEGORY_CODE || String(rootCat.CATEGORY_ID),
                        name: this.scoring.getCategoryDisplayName(rootCat),
                        score: this.scoring.averageNumbers(bucket.ALL),
                        org_avg: orgAvgByCategory.get(rootCatId) ?? null,
                        tiers: {
                            SELF: this.scoring.averageNumbers(bucket.SELF),
                            MANAGER: this.scoring.averageNumbers(bucket.MANAGER),
                            PEER: showPeers ? this.scoring.averageNumbers(bucket.PEER) : null,
                            SUBORDINATE: showSubs
                                ? this.scoring.averageNumbers(bucket.SUBORDINATE)
                                : null,
                        },
                        subfactors,
                    });
                }

                // Build question_breakdown
                const orderedQuestionIds = Array.from(
                    new Set([
                        ...formItems.map((fi) => fi.QUESTION_ID),
                        ...questions.map((q) => q.QUESTION_ID),
                    ]),
                );

                const questionBreakdown: QuestionBreakdownDto[] = orderedQuestionIds
                    .map((qId) => {
                        const q = questionMap.get(qId);
                        if (!q) return null;

                        const rootCat = this.scoring.resolveRootCategory(
                            q.CATEGORY_ID,
                            categoryMap,
                        );
                        const qAnswers = answersByQuestion.get(qId) ?? [];

                        let selfScore: number | null = null;
                        let superiorScore: number | null = null;
                        const peersObj: Record<string, number | null> = {};
                        const subsObj: Record<string, number | null> = {};
                        const reasons: Array<{
                            tag: string;
                            score: number | null;
                            reason: string;
                        }> = [];
                        const validScores: number[] = [];

                        for (const item of qAnswers) {
                            const type = item.assignment.EVALUATOR_TYPE;
                            if (type === 'SELF') {
                                selfScore = item.score;
                                if (item.score !== null && item.score > 0)
                                    validScores.push(item.score);
                                if (item.reason) {
                                    reasons.push({
                                        tag: 'SELF',
                                        score: item.score,
                                        reason: item.reason,
                                    });
                                }
                            } else if (type === 'MANAGER') {
                                superiorScore = item.score;
                                if (item.score !== null && item.score > 0)
                                    validScores.push(item.score);
                                if (item.reason) {
                                    reasons.push({
                                        tag: 'SUPERIOR',
                                        score: item.score,
                                        reason: item.reason,
                                    });
                                }
                            } else if (type === 'PEER' && showPeers) {
                                peersObj[item.code] = item.score;
                                if (item.score !== null && item.score > 0)
                                    validScores.push(item.score);
                                if (item.reason) {
                                    reasons.push({
                                        tag: item.code,
                                        score: item.score,
                                        reason: item.reason,
                                    });
                                }
                            } else if (type === 'SUBORDINATE' && showSubs) {
                                subsObj[item.code] = item.score;
                                if (item.score !== null && item.score > 0)
                                    validScores.push(item.score);
                                if (item.reason) {
                                    reasons.push({
                                        tag: item.code,
                                        score: item.score,
                                        reason: item.reason,
                                    });
                                }
                            }
                        }

                        const sum = this.scoring.round2(validScores.reduce((acc, v) => acc + v, 0));
                        const avg = this.scoring.averageNumbers(validScores);

                        return {
                            category_name:
                                rootCat?.NAME_EN ||
                                rootCat?.NAME_TH ||
                                rootCat?.CATEGORY_CODE ||
                                '',
                            question_text: q.QUESTION_TEXT_TH || q.QUESTION_TEXT_EN || '',
                            sum,
                            avg,
                            scores: {
                                SELF: selfScore,
                                SUPERIOR: superiorScore,
                                PEERS: peersObj,
                                SUBORDINATES: subsObj,
                            },
                            reasons,
                        };
                    })
                    .filter((item): item is QuestionBreakdownDto => item !== null);

                // Build comments
                const strengths: Array<{ tier: string; text: string }> = [];
                const improvements: Array<{ tier: string; text: string }> = [];

                for (const a of assignments) {
                    if (a.STATUS !== 'SUBMITTED') continue;
                    if (a.EVALUATOR_TYPE === 'PEER' && !showPeers) continue;
                    if (a.EVALUATOR_TYPE === 'SUBORDINATE' && !showSubs) continue;

                    const aad = `${a.PERIOD_ID}|${a.ASSIGNMENT_ID}`;
                    const sText = (decryptVoiceValue(a.OVERALL_STRENGTH_ENC, aad) ?? '').trim();
                    const iText = (decryptVoiceValue(a.OVERALL_IMPROVEMENT_ENC, aad) ?? '').trim();
                    if (sText) {
                        strengths.push({ tier: a.EVALUATOR_TYPE, text: sText });
                    }
                    if (iText) {
                        improvements.push({ tier: a.EVALUATOR_TYPE, text: iText });
                    }
                }

                await writeVoiceAuditLog(ds.manager, {
                    ACTOR_EMPNO: audit?.actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'VIEW_REPORT',
                    TARGET_TABLE: 'VOICE_EVALUATION_RESULTS',
                    TARGET_RECORD_ID: evalResult?.RESULT_ID ?? evaluatee.EVALUATEE_ID,
                    PERIOD_ID: periodId,
                    TARGET_EMPNO_HASH: empnoHash,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Viewed 360 overview report for evaluateeId=${evaluatee.EVALUATEE_ID}`,
                });

                return {
                    empno: normalizedEmpno,
                    name:
                        decryptVoiceValue(evaluatee.SNAPSHOT_EMP_NAME_ENC) ||
                        empUser?.name ||
                        normalizedEmpno,
                    position: evaluatee.SNAPSHOT_POS_NAME || empUser?.position || '',
                    department:
                        evaluatee.SNAPSHOT_DEPT_NAME ||
                        evaluatee.SNAPSHOT_SEC_NAME ||
                        evaluatee.SNAPSHOT_DIV_NAME ||
                        empUser?.department ||
                        '',
                    group:
                        evalResult?.NINE_BOX_GROUP !== null &&
                        evalResult?.NINE_BOX_GROUP !== undefined
                            ? Number(evalResult.NINE_BOX_GROUP)
                            : this.scoring.resolveNineBoxGroup(
                                  potentialPercent,
                                  performanceScore,
                                  nineBoxConfigs,
                              ),
                    performance_score: performanceScore,
                    potential_percent: potentialPercent,
                    superior_name: managerUser?.name || managerEmpno || null,
                    peer_codes: showPeers ? peerCodes : [],
                    subordinate_codes: showSubs ? subordinateCodes : [],
                    tier_scores: tierScores,
                    evaluator_counts: evaluatorCounts,
                    competency_scores: competencyScores,
                    question_breakdown: questionBreakdown,
                    comments: {
                        strengths,
                        improvements,
                    },
                };
            },
            VOICE_EVALUATION_ENTITIES,
        );
    }
}
