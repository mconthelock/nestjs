import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';

import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_QUESTION_SCALES } from 'src/common/Entities/hradmin/table/VOICE_QUESTION_SCALES.entity';
import { VOICE_QUESTION_TYPES } from 'src/common/Entities/hradmin/table/VOICE_QUESTION_TYPES.entity';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';
import { resolveVoiceActor } from '../shared/voice-audit.util';

import {
    BulkImportQuestionItemDto,
    BulkImportQuestionsDto,
} from './dto/bulk-import-questions.dto';
import { CreateQuestionDto, QuestionScaleDto } from './dto/create-question.dto';
import { ReorderQuestionDto } from './dto/reorder-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

const ALLOWED_EVALUATION_TYPES = ['360', 'HR'] as const;

export interface QuestionScaleResponse {
    SCALE_ID?: number;
    SCORE_VALUE: number;
    LABEL_TH: string | null;
    LABEL_EN: string | null;
    IS_ENABLED: number;
    REQUIRE_REASON: number;
}

export interface QuestionResponse extends VOICE_QUESTIONS {
    APPLICABLE_TYPES: string[];
    SCALES: QuestionScaleResponse[];
}

interface ValidatedQuestionPayload {
    CATEGORY_ID: number;
    QUESTION_TEXT_TH: string;
    QUESTION_TEXT_EN: string | null;
    DESCRIPTION_TH: string | null;
    DESCRIPTION_EN: string | null;
    SORT_ORDER?: number;
    IS_ACTIVE: number;
    CREATED_BY?: string;
    CREATED_AT?: Date;
    UPDATED_BY?: string;
    UPDATED_AT?: Date;
    APPLICABLE_TYPES: string[];
    SCALES: Array<{
        SCORE_VALUE: number;
        LABEL_TH: string | null;
        LABEL_EN: string | null;
        IS_ENABLED: number;
        REQUIRE_REASON: number;
    }>;
}

@Injectable()
export class QuestionsService {
    constructor(
        @InjectRepository(VOICE_QUESTIONS, 'datacenterConnection')
        private readonly questionRepo: Repository<VOICE_QUESTIONS>,
        @InjectRepository(VOICE_CATEGORIES, 'datacenterConnection')
        private readonly categoryRepo: Repository<VOICE_CATEGORIES>,
        @InjectRepository(VOICE_QUESTION_TYPES, 'datacenterConnection')
        private readonly typeRepo: Repository<VOICE_QUESTION_TYPES>,
        @InjectRepository(VOICE_QUESTION_SCALES, 'datacenterConnection')
        private readonly scaleRepo: Repository<VOICE_QUESTION_SCALES>,
        @InjectRepository(VOICE_FORM_ITEMS, 'datacenterConnection')
        private readonly formItemRepo: Repository<VOICE_FORM_ITEMS>,
        @InjectDataSource('datacenterConnection')
        private readonly dataSource: DataSource,
    ) {}

    async findAll(categoryId?: number): Promise<QuestionResponse[]> {
        const where =
            categoryId !== undefined && !Number.isNaN(categoryId)
                ? { CATEGORY_ID: categoryId }
                : {};

        const questions = await this.questionRepo.find({
            where,
            order: {
                SORT_ORDER: 'ASC',
                QUESTION_ID: 'ASC',
            },
        });

        return this.attachRelations(questions);
    }

    async findOne(id: number): Promise<QuestionResponse> {
        const question = await this.questionRepo.findOneBy({ QUESTION_ID: id });
        if (!question) {
            throw new NotFoundException(`Question #${id} not found`);
        }

        const [enriched] = await this.attachRelations([question]);
        return enriched;
    }

    async create(dto: CreateQuestionDto, actor?: string): Promise<QuestionResponse> {
        const { payload, reasons } = await this.validateBusinessRules(dto);
        if (reasons.length > 0) {
            throw new BadRequestException(reasons.join('; '));
        }

        const now = new Date();
        const createdBy = resolveVoiceActor(payload.CREATED_BY, actor);
        const updatedBy = resolveVoiceActor(payload.UPDATED_BY, actor, createdBy);

        const createdId = await this.dataSource.transaction(async (manager) => {
            const sortOrder =
                payload.SORT_ORDER ??
                (await this.getNextSortOrder(manager, payload.CATEGORY_ID));

            const questionEntity = manager.create(VOICE_QUESTIONS, {
                CATEGORY_ID: payload.CATEGORY_ID,
                QUESTION_TEXT_TH: payload.QUESTION_TEXT_TH,
                QUESTION_TEXT_EN: payload.QUESTION_TEXT_EN,
                DESCRIPTION_TH: payload.DESCRIPTION_TH,
                DESCRIPTION_EN: payload.DESCRIPTION_EN,
                SORT_ORDER: sortOrder,
                IS_ACTIVE: payload.IS_ACTIVE,
                CREATED_BY: createdBy,
                CREATED_AT: payload.CREATED_AT ?? now,
                UPDATED_BY: updatedBy,
                UPDATED_AT: payload.UPDATED_AT ?? now,
            });

            const saved = await manager.save(VOICE_QUESTIONS, questionEntity);

            await this.insertChildren(
                manager,
                saved.QUESTION_ID,
                payload.APPLICABLE_TYPES,
                payload.SCALES,
            );

            return saved.QUESTION_ID;
        });

        return this.findOne(createdId);
    }

    async update(
        id: number,
        dto: UpdateQuestionDto,
        actor?: string,
    ): Promise<QuestionResponse> {
        const existing = await this.questionRepo.findOneBy({ QUESTION_ID: id });
        if (!existing) {
            throw new NotFoundException(`Question #${id} not found`);
        }

        const [existingTypes, existingScales] = await Promise.all([
            this.typeRepo.findBy({ QUESTION_ID: id }),
            this.scaleRepo.find({
                where: { QUESTION_ID: id },
                order: { SCORE_VALUE: 'ASC' },
            }),
        ]);

        const mergedInput: BulkImportQuestionItemDto = {
            CATEGORY_ID: dto.CATEGORY_ID ?? existing.CATEGORY_ID,
            QUESTION_TEXT_TH: dto.QUESTION_TEXT_TH ?? existing.QUESTION_TEXT_TH,
            QUESTION_TEXT_EN:
                dto.QUESTION_TEXT_EN !== undefined
                    ? dto.QUESTION_TEXT_EN
                    : existing.QUESTION_TEXT_EN,
            DESCRIPTION_TH:
                dto.DESCRIPTION_TH !== undefined
                    ? dto.DESCRIPTION_TH
                    : existing.DESCRIPTION_TH,
            DESCRIPTION_EN:
                dto.DESCRIPTION_EN !== undefined
                    ? dto.DESCRIPTION_EN
                    : existing.DESCRIPTION_EN,
            SORT_ORDER: dto.SORT_ORDER ?? existing.SORT_ORDER,
            IS_ACTIVE: dto.IS_ACTIVE ?? existing.IS_ACTIVE,
            UPDATED_BY: dto.UPDATED_BY ?? actor ?? existing.UPDATED_BY,
            APPLICABLE_TYPES:
                dto.APPLICABLE_TYPES !== undefined
                    ? dto.APPLICABLE_TYPES
                    : existingTypes.map((t) => t.EVALUATION_TYPE),
            SCALES:
                dto.SCALES !== undefined
                    ? dto.SCALES
                    : existingScales.map((s) => ({
                          SCORE_VALUE: s.SCORE_VALUE,
                          LABEL_TH: s.LABEL_TH,
                          LABEL_EN: s.LABEL_EN,
                          IS_ENABLED: s.IS_ENABLED,
                          REQUIRE_REASON: s.REQUIRE_REASON,
                      })),
        };

        const { payload, reasons } = await this.validateBusinessRules(mergedInput);
        if (reasons.length > 0) {
            throw new BadRequestException(reasons.join('; '));
        }

        const now = new Date();
        const updatedBy = resolveVoiceActor(dto.UPDATED_BY, actor, existing.UPDATED_BY);

        await this.dataSource.transaction(async (manager) => {
            await manager.update(
                VOICE_QUESTIONS,
                { QUESTION_ID: id },
                {
                    CATEGORY_ID: payload.CATEGORY_ID,
                    QUESTION_TEXT_TH: payload.QUESTION_TEXT_TH,
                    QUESTION_TEXT_EN: payload.QUESTION_TEXT_EN,
                    DESCRIPTION_TH: payload.DESCRIPTION_TH,
                    DESCRIPTION_EN: payload.DESCRIPTION_EN,
                    SORT_ORDER: payload.SORT_ORDER ?? existing.SORT_ORDER,
                    IS_ACTIVE: payload.IS_ACTIVE,
                    UPDATED_BY: updatedBy,
                    UPDATED_AT: dto.UPDATED_AT ?? now,
                },
            );

            await manager.delete(VOICE_QUESTION_TYPES, { QUESTION_ID: id });
            await manager.delete(VOICE_QUESTION_SCALES, { QUESTION_ID: id });

            await this.insertChildren(
                manager,
                id,
                payload.APPLICABLE_TYPES,
                payload.SCALES,
            );
        });

        return this.findOne(id);
    }

    async remove(id: number): Promise<{ deleted: true; QUESTION_ID: number }> {
        const existing = await this.questionRepo.findOneBy({ QUESTION_ID: id });
        if (!existing) {
            throw new NotFoundException(`Question #${id} not found`);
        }

        const usageCount = await this.formItemRepo.countBy({ QUESTION_ID: id });
        if (usageCount > 0) {
            throw new ConflictException(
                `ไม่สามารถลบคำถาม #${id} ได้ เนื่องจากถูกใช้งานอยู่ในแบบประเมินแล้ว (${usageCount} รายการ)`,
            );
        }

        await this.dataSource.transaction(async (manager) => {
            await manager.delete(VOICE_QUESTION_TYPES, { QUESTION_ID: id });
            await manager.delete(VOICE_QUESTION_SCALES, { QUESTION_ID: id });
            await manager.delete(VOICE_QUESTIONS, { QUESTION_ID: id });
        });

        return { deleted: true, QUESTION_ID: id };
    }

    async reorder(
        id: number,
        dto: ReorderQuestionDto,
        actor?: string,
    ): Promise<{
        reordered: boolean;
        QUESTION_ID: number;
        CATEGORY_ID: number;
    }> {
        const current = await this.questionRepo.findOneBy({ QUESTION_ID: id });
        if (!current) {
            throw new NotFoundException(`Question #${id} not found`);
        }

        const reordered = await this.dataSource.transaction(async (manager) => {
            const siblings = await manager.find(VOICE_QUESTIONS, {
                where: { CATEGORY_ID: current.CATEGORY_ID },
                order: {
                    SORT_ORDER: 'ASC',
                    QUESTION_ID: 'ASC',
                },
            });

            const currentIndex = siblings.findIndex((q) => q.QUESTION_ID === id);
            if (currentIndex === -1) {
                return false;
            }

            const targetIndex =
                dto.direction === 'up' ? currentIndex - 1 : currentIndex + 1;

            if (targetIndex < 0 || targetIndex >= siblings.length) {
                return false;
            }

            const currentItem = siblings[currentIndex];
            const targetItem = siblings[targetIndex];
            const now = new Date();

            if (currentItem.SORT_ORDER !== targetItem.SORT_ORDER) {
                const currentSort = currentItem.SORT_ORDER;
                const targetSort = targetItem.SORT_ORDER;

                await manager.update(
                    VOICE_QUESTIONS,
                    { QUESTION_ID: currentItem.QUESTION_ID },
                    {
                        SORT_ORDER: targetSort,
                        ...(actor ? { UPDATED_BY: actor } : {}),
                        UPDATED_AT: now,
                    },
                );

                await manager.update(
                    VOICE_QUESTIONS,
                    { QUESTION_ID: targetItem.QUESTION_ID },
                    {
                        SORT_ORDER: currentSort,
                        ...(actor ? { UPDATED_BY: actor } : {}),
                        UPDATED_AT: now,
                    },
                );
            } else {
                // Normalize duplicate SORT_ORDER values so the swap is persisted deterministically
                [siblings[currentIndex], siblings[targetIndex]] = [
                    siblings[targetIndex],
                    siblings[currentIndex],
                ];

                for (let i = 0; i < siblings.length; i++) {
                    await manager.update(
                        VOICE_QUESTIONS,
                        { QUESTION_ID: siblings[i].QUESTION_ID },
                        {
                            SORT_ORDER: i + 1,
                            ...(actor ? { UPDATED_BY: actor } : {}),
                            UPDATED_AT: now,
                        },
                    );
                }
            }

            return true;
        });

        return {
            reordered,
            QUESTION_ID: id,
            CATEGORY_ID: current.CATEGORY_ID,
        };
    }

    async bulkImport(
        dto: BulkImportQuestionsDto,
        actor?: string,
    ): Promise<{ count: number; items: QuestionResponse[] }> {
        const validatedPayloads: ValidatedQuestionPayload[] = [];
        const errors: Array<{ index: number; reasons: string[] }> = [];

        for (let index = 0; index < dto.items.length; index++) {
            const item = dto.items[index];
            const { payload, reasons } = await this.validateBusinessRules(item);
            if (reasons.length > 0) {
                errors.push({ index, reasons });
            } else {
                validatedPayloads.push(payload);
            }
        }

        if (errors.length > 0) {
            throw new UnprocessableEntityException({
                message: 'Bulk import validation failed',
                errors,
            });
        }

        const now = new Date();
        const createdIds = await this.dataSource.transaction(async (manager) => {
            const nextSortByCategory = new Map<number, number>();
            const ids: number[] = [];

            for (const payload of validatedPayloads) {
                let nextSort = nextSortByCategory.get(payload.CATEGORY_ID);
                if (nextSort === undefined) {
                    nextSort = await this.getNextSortOrder(manager, payload.CATEGORY_ID);
                }

                const createdBy = resolveVoiceActor(payload.CREATED_BY, actor);
                const updatedBy = resolveVoiceActor(payload.UPDATED_BY, actor, createdBy);

                const questionEntity = manager.create(VOICE_QUESTIONS, {
                    CATEGORY_ID: payload.CATEGORY_ID,
                    QUESTION_TEXT_TH: payload.QUESTION_TEXT_TH,
                    QUESTION_TEXT_EN: payload.QUESTION_TEXT_EN,
                    DESCRIPTION_TH: payload.DESCRIPTION_TH,
                    DESCRIPTION_EN: payload.DESCRIPTION_EN,
                    SORT_ORDER: nextSort,
                    IS_ACTIVE: payload.IS_ACTIVE,
                    CREATED_BY: createdBy,
                    CREATED_AT: now,
                    UPDATED_BY: updatedBy,
                    UPDATED_AT: now,
                });

                const saved = await manager.save(VOICE_QUESTIONS, questionEntity);

                await this.insertChildren(
                    manager,
                    saved.QUESTION_ID,
                    payload.APPLICABLE_TYPES,
                    payload.SCALES,
                );

                nextSortByCategory.set(payload.CATEGORY_ID, nextSort + 1);
                ids.push(saved.QUESTION_ID);
            }

            return ids;
        });

        const createdQuestions = await this.questionRepo.find({
            where: { QUESTION_ID: In(createdIds) },
            order: {
                SORT_ORDER: 'ASC',
                QUESTION_ID: 'ASC',
            },
        });

        const items = await this.attachRelations(createdQuestions);
        return {
            count: items.length,
            items,
        };
    }

    private async attachRelations(
        questions: VOICE_QUESTIONS[],
    ): Promise<QuestionResponse[]> {
        if (questions.length === 0) {
            return [];
        }

        const questionIds = questions.map((q) => q.QUESTION_ID);

        const [types, scales] = await Promise.all([
            this.typeRepo.findBy({ QUESTION_ID: In(questionIds) }),
            this.scaleRepo.find({
                where: { QUESTION_ID: In(questionIds) },
                order: { SCORE_VALUE: 'ASC' },
            }),
        ]);

        const typesMap = new Map<number, string[]>();
        for (const t of types) {
            const list = typesMap.get(t.QUESTION_ID) ?? [];
            list.push(t.EVALUATION_TYPE);
            typesMap.set(t.QUESTION_ID, list);
        }

        const scalesMap = new Map<number, QuestionScaleResponse[]>();
        for (const s of scales) {
            const list = scalesMap.get(s.QUESTION_ID) ?? [];
            list.push({
                SCALE_ID: s.SCALE_ID,
                SCORE_VALUE: s.SCORE_VALUE,
                LABEL_TH: s.LABEL_TH ?? null,
                LABEL_EN: s.LABEL_EN ?? null,
                IS_ENABLED: s.IS_ENABLED,
                REQUIRE_REASON: s.REQUIRE_REASON,
            });
            scalesMap.set(s.QUESTION_ID, list);
        }

        return questions.map((q) => ({
            ...q,
            APPLICABLE_TYPES: typesMap.get(q.QUESTION_ID) ?? [],
            SCALES: scalesMap.get(q.QUESTION_ID) ?? [],
        }));
    }

    private async validateBusinessRules(
        input: CreateQuestionDto | BulkImportQuestionItemDto,
    ): Promise<{ payload: ValidatedQuestionPayload; reasons: string[] }> {
        const reasons: string[] = [];

        // 1. CATEGORY_ID must exist and be a Leaf Node
        const categoryId = Number(input.CATEGORY_ID);
        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            reasons.push('CATEGORY_ID must be a valid positive integer');
        } else {
            const category = await this.categoryRepo.findOneBy({
                CATEGORY_ID: categoryId,
            });
            if (!category) {
                reasons.push(`CATEGORY_ID ${categoryId} does not exist`);
            } else {
                const childCount = await this.categoryRepo.countBy({
                    PARENT_ID: categoryId,
                });
                if (childCount > 0) {
                    reasons.push(
                        `CATEGORY_ID ${categoryId} must be a leaf node (has ${childCount} child categories)`,
                    );
                }
            }
        }

        // 2. QUESTION_TEXT_TH must be non-empty
        const questionTextTh =
            typeof input.QUESTION_TEXT_TH === 'string'
                ? input.QUESTION_TEXT_TH.trim()
                : '';
        if (!questionTextTh) {
            reasons.push('QUESTION_TEXT_TH is required and cannot be empty');
        }

        // 3. APPLICABLE_TYPES: default ['360', 'HR'], must have >= 1 and all in ['360', 'HR']
        let applicableTypes: string[];
        if (input.APPLICABLE_TYPES === undefined) {
            applicableTypes = ['360', 'HR'];
        } else if (!Array.isArray(input.APPLICABLE_TYPES) || input.APPLICABLE_TYPES.length === 0) {
            reasons.push('APPLICABLE_TYPES must contain at least one value (360 or HR)');
            applicableTypes = [];
        } else {
            const invalidTypes = input.APPLICABLE_TYPES.filter(
                (t) => !(ALLOWED_EVALUATION_TYPES as readonly string[]).includes(t),
            );
            if (invalidTypes.length > 0) {
                reasons.push(
                    `APPLICABLE_TYPES contains invalid values: ${invalidTypes.join(', ')} (allowed: 360, HR)`,
                );
            }
            applicableTypes = Array.from(new Set(input.APPLICABLE_TYPES));
        }

        // 4. SCALES validation
        const rawScales = input.SCALES as QuestionScaleDto[] | undefined;
        const normalizedScales: ValidatedQuestionPayload['SCALES'] = [];

        if (!Array.isArray(rawScales) || rawScales.length === 0) {
            reasons.push('SCALES must contain at least 2 enabled score levels (0-4)');
        } else {
            const seenScores = new Set<number>();
            let enabledCount = 0;

            for (const scale of rawScales) {
                const scoreValue = Number(scale.SCORE_VALUE);
                if (!Number.isInteger(scoreValue) || scoreValue < 0 || scoreValue > 4) {
                    reasons.push(
                        `SCALES.SCORE_VALUE (${scale.SCORE_VALUE}) must be an integer between 0 and 4`,
                    );
                } else if (seenScores.has(scoreValue)) {
                    reasons.push(`Duplicate SCALES.SCORE_VALUE: ${scoreValue}`);
                } else {
                    seenScores.add(scoreValue);
                }

                const isEnabled =
                    scale.IS_ENABLED !== undefined ? Number(scale.IS_ENABLED) : 1;
                const requireReason =
                    scale.REQUIRE_REASON !== undefined ? Number(scale.REQUIRE_REASON) : 0;

                if (isEnabled !== 0 && isEnabled !== 1) {
                    reasons.push(
                        `SCALES.IS_ENABLED for score ${scoreValue} must be 0 or 1`,
                    );
                }
                if (requireReason !== 0 && requireReason !== 1) {
                    reasons.push(
                        `SCALES.REQUIRE_REASON for score ${scoreValue} must be 0 or 1`,
                    );
                }

                const labelTh =
                    typeof scale.LABEL_TH === 'string' ? scale.LABEL_TH.trim() : '';
                if (isEnabled === 1) {
                    enabledCount++;
                    if (!labelTh) {
                        reasons.push(
                            `SCALES.LABEL_TH is required for enabled score ${scoreValue}`,
                        );
                    }
                }

                normalizedScales.push({
                    SCORE_VALUE: scoreValue,
                    LABEL_TH: labelTh || null,
                    LABEL_EN:
                        typeof scale.LABEL_EN === 'string'
                            ? scale.LABEL_EN.trim() || null
                            : null,
                    IS_ENABLED: isEnabled,
                    REQUIRE_REASON: requireReason,
                });
            }

            if (enabledCount < 2) {
                reasons.push('SCALES must have at least 2 levels with IS_ENABLED = 1');
            }
        }

        const isActive =
            input.IS_ACTIVE !== undefined ? Number(input.IS_ACTIVE) : 1;
        if (isActive !== 0 && isActive !== 1) {
            reasons.push('IS_ACTIVE must be 0 or 1');
        }

        return {
            reasons,
            payload: {
                CATEGORY_ID: categoryId,
                QUESTION_TEXT_TH: questionTextTh,
                QUESTION_TEXT_EN:
                    typeof input.QUESTION_TEXT_EN === 'string'
                        ? input.QUESTION_TEXT_EN.trim() || null
                        : null,
                DESCRIPTION_TH:
                    typeof input.DESCRIPTION_TH === 'string'
                        ? input.DESCRIPTION_TH.trim() || null
                        : null,
                DESCRIPTION_EN:
                    typeof input.DESCRIPTION_EN === 'string'
                        ? input.DESCRIPTION_EN.trim() || null
                        : null,
                SORT_ORDER:
                    input.SORT_ORDER !== undefined
                        ? Number(input.SORT_ORDER)
                        : undefined,
                IS_ACTIVE: isActive,
                CREATED_BY: input.CREATED_BY,
                CREATED_AT:
                    'CREATED_AT' in input ? input.CREATED_AT : undefined,
                UPDATED_BY: input.UPDATED_BY,
                UPDATED_AT:
                    'UPDATED_AT' in input ? input.UPDATED_AT : undefined,
                APPLICABLE_TYPES: applicableTypes,
                SCALES: normalizedScales.sort((a, b) => a.SCORE_VALUE - b.SCORE_VALUE),
            },
        };
    }

    private async getNextSortOrder(
        manager: EntityManager,
        categoryId: number,
    ): Promise<number> {
        const result = await manager
            .createQueryBuilder(VOICE_QUESTIONS, 'q')
            .select('MAX(q.SORT_ORDER)', 'maxSort')
            .where('q.CATEGORY_ID = :categoryId', { categoryId })
            .getRawOne<{ maxSort: string | number | null }>();

        const maxSort =
            result?.maxSort !== null && result?.maxSort !== undefined
                ? Number(result.maxSort)
                : 0;

        return (Number.isNaN(maxSort) ? 0 : maxSort) + 1;
    }

    private async insertChildren(
        manager: EntityManager,
        questionId: number,
        applicableTypes: string[],
        scales: ValidatedQuestionPayload['SCALES'],
    ): Promise<void> {
        if (applicableTypes.length > 0) {
            const typeEntities = applicableTypes.map((evaluationType) =>
                manager.create(VOICE_QUESTION_TYPES, {
                    QUESTION_ID: questionId,
                    EVALUATION_TYPE: evaluationType,
                }),
            );
            await manager.save(VOICE_QUESTION_TYPES, typeEntities);
        }

        if (scales.length > 0) {
            const scaleEntities = scales.map((scale) =>
                manager.create(VOICE_QUESTION_SCALES, {
                    QUESTION_ID: questionId,
                    SCORE_VALUE: scale.SCORE_VALUE,
                    LABEL_TH: scale.LABEL_TH,
                    LABEL_EN: scale.LABEL_EN,
                    IS_ENABLED: scale.IS_ENABLED,
                    REQUIRE_REASON: scale.REQUIRE_REASON,
                }),
            );
            await manager.save(VOICE_QUESTION_SCALES, scaleEntities);
        }
    }
}
