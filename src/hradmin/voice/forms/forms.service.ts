import {
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, In, Repository } from 'typeorm';

import { VOICE_EVALUATION_FORMS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_FORMS.entity';
import { resolveVoiceActor } from '../shared/voice-audit.util';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_POSITION_CONFIGS } from 'src/common/Entities/hradmin/table/VOICE_POSITION_CONFIGS.entity';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';

import { CopyPositionFormsDto } from './dto/copy-position-forms.dto';
import { UpsertFormDto } from './dto/upsert-form.dto';

const ALLOWED_EVALUATION_TYPES = ['360', 'HR'] as const;
const ALLOWED_EVALUATOR_TYPES = [
    'SELF',
    'MANAGER',
    'PEER',
    'SUBORDINATE',
] as const;
const BASE_TIERS = ['SELF', 'MANAGER', 'PEER'] as const;

export interface FormFilterParams {
    EVALUATION_TYPE?: string;
    POSITION_CONFIG_ID?: number;
    EVALUATOR_TYPE?: string;
}

export interface FormResponse extends VOICE_EVALUATION_FORMS {
    ITEMS: VOICE_FORM_ITEMS[];
}

@Injectable()
export class FormsService {
    constructor(
        @InjectRepository(VOICE_EVALUATION_FORMS, 'datacenterConnection')
        private readonly formRepo: Repository<VOICE_EVALUATION_FORMS>,
        @InjectRepository(VOICE_FORM_ITEMS, 'datacenterConnection')
        private readonly formItemRepo: Repository<VOICE_FORM_ITEMS>,
        @InjectRepository(VOICE_POSITION_CONFIGS, 'datacenterConnection')
        private readonly positionConfigRepo: Repository<VOICE_POSITION_CONFIGS>,
        @InjectRepository(VOICE_QUESTIONS, 'datacenterConnection')
        private readonly questionRepo: Repository<VOICE_QUESTIONS>,
        @InjectDataSource('datacenterConnection')
        private readonly dataSource: DataSource,
    ) {}

    async findAll(filters: FormFilterParams = {}): Promise<FormResponse[]> {
        const where: FindOptionsWhere<VOICE_EVALUATION_FORMS> = {};

        if (filters.EVALUATION_TYPE) {
            where.EVALUATION_TYPE = filters.EVALUATION_TYPE;
        }
        if (
            filters.POSITION_CONFIG_ID !== undefined &&
            !Number.isNaN(filters.POSITION_CONFIG_ID)
        ) {
            where.POSITION_CONFIG_ID = filters.POSITION_CONFIG_ID;
        }
        if (filters.EVALUATOR_TYPE) {
            where.EVALUATOR_TYPE = filters.EVALUATOR_TYPE;
        }

        const forms = await this.formRepo.find({
            where,
            order: {
                FORM_ID: 'ASC',
            },
        });

        return this.attachItems(forms);
    }

    async upsert(
        evaluationType: string,
        positionConfigId: number,
        evaluatorType: string,
        dto: UpsertFormDto,
        actor?: string,
    ): Promise<FormResponse> {
        if (
            !(ALLOWED_EVALUATION_TYPES as readonly string[]).includes(
                evaluationType,
            )
        ) {
            throw new UnprocessableEntityException(
                `Invalid EVALUATION_TYPE '${evaluationType}'. Allowed values: ${ALLOWED_EVALUATION_TYPES.join(', ')}`,
            );
        }

        if (
            !(ALLOWED_EVALUATOR_TYPES as readonly string[]).includes(
                evaluatorType,
            )
        ) {
            throw new UnprocessableEntityException(
                `Invalid EVALUATOR_TYPE '${evaluatorType}'. Allowed values: ${ALLOWED_EVALUATOR_TYPES.join(', ')}`,
            );
        }

        const positionConfig = await this.positionConfigRepo.findOneBy({
            POSITION_CONFIG_ID: positionConfigId,
        });
        if (!positionConfig) {
            throw new NotFoundException(
                `Position config #${positionConfigId} not found`,
            );
        }

        if (
            evaluatorType === 'SUBORDINATE' &&
            Number(positionConfig.HAS_SUBORDINATE) !== 1
        ) {
            throw new UnprocessableEntityException(
                `Position config #${positionConfigId} does not have subordinates enabled (HAS_SUBORDINATE = 0)`,
            );
        }

        const items = Array.isArray(dto.ITEMS) ? dto.ITEMS : [];
        const questionIds = items.map((item) => Number(item.QUESTION_ID));
        const uniqueQuestionIds = new Set(questionIds);

        if (uniqueQuestionIds.size !== questionIds.length) {
            throw new UnprocessableEntityException(
                'ITEMS contains duplicate QUESTION_ID values',
            );
        }

        if (questionIds.length > 0) {
            const existingQuestions = await this.questionRepo.find({
                where: { QUESTION_ID: In(questionIds) },
                select: ['QUESTION_ID'],
            });
            const existingSet = new Set(
                existingQuestions.map((q) => Number(q.QUESTION_ID)),
            );
            const missingIds = questionIds.filter((id) => !existingSet.has(id));
            if (missingIds.length > 0) {
                throw new UnprocessableEntityException(
                    `Invalid QUESTION_ID(s): ${missingIds.join(', ')} do not exist`,
                );
            }
        }

        const now = new Date();
        const savedFormId = await this.dataSource.transaction(
            async (manager) => {
                let form = await manager.findOneBy(VOICE_EVALUATION_FORMS, {
                    EVALUATION_TYPE: evaluationType,
                    POSITION_CONFIG_ID: positionConfigId,
                    EVALUATOR_TYPE: evaluatorType,
                });

                if (form) {
                    const updatedBy = resolveVoiceActor(
                        dto.UPDATED_BY,
                        actor,
                        form.UPDATED_BY,
                    );
                    await manager.update(
                        VOICE_EVALUATION_FORMS,
                        { FORM_ID: form.FORM_ID },
                        {
                            STATUS: dto.STATUS ?? form.STATUS,
                            ALLOW_ADMIN_EDITING:
                                dto.ALLOW_ADMIN_EDITING !== undefined
                                    ? Number(dto.ALLOW_ADMIN_EDITING)
                                    : form.ALLOW_ADMIN_EDITING,
                            UPDATED_BY: updatedBy,
                            UPDATED_AT: now,
                        },
                    );
                } else {
                    const createdBy = resolveVoiceActor(dto.CREATED_BY, actor);
                    const updatedBy = resolveVoiceActor(
                        dto.UPDATED_BY,
                        actor,
                        createdBy,
                    );
                    const entity = manager.create(VOICE_EVALUATION_FORMS, {
                        EVALUATION_TYPE: evaluationType,
                        POSITION_CONFIG_ID: positionConfigId,
                        EVALUATOR_TYPE: evaluatorType,
                        STATUS: dto.STATUS ?? 'DRAFT',
                        ALLOW_ADMIN_EDITING:
                            dto.ALLOW_ADMIN_EDITING !== undefined
                                ? Number(dto.ALLOW_ADMIN_EDITING)
                                : 0,
                        CREATED_BY: createdBy,
                        CREATED_AT: now,
                        UPDATED_BY: updatedBy,
                        UPDATED_AT: now,
                    });
                    form = await manager.save(VOICE_EVALUATION_FORMS, entity);
                }

                await manager.delete(VOICE_FORM_ITEMS, {
                    FORM_ID: form.FORM_ID,
                });

                if (items.length > 0) {
                    const itemEntities = items.map((item, index) =>
                        manager.create(VOICE_FORM_ITEMS, {
                            FORM_ID: form.FORM_ID,
                            QUESTION_ID: Number(item.QUESTION_ID),
                            SORT_ORDER: index + 1,
                            IS_REQUIRED:
                                item.IS_REQUIRED !== undefined
                                    ? Number(item.IS_REQUIRED)
                                    : 1,
                        }),
                    );
                    await manager.save(VOICE_FORM_ITEMS, itemEntities);
                }

                return form.FORM_ID;
            },
        );

        const savedForm = await this.formRepo.findOneBy({
            FORM_ID: savedFormId,
        });
        const [enriched] = await this.attachItems([savedForm]);
        return enriched;
    }

    async copyPosition(
        dto: CopyPositionFormsDto,
        actor?: string,
    ): Promise<{ copied_tiers: string[]; count: number }> {
        const {
            sourceEvalType,
            sourcePositionId,
            targetEvalType,
            targetPositionId,
        } = dto;

        if (
            !(ALLOWED_EVALUATION_TYPES as readonly string[]).includes(
                sourceEvalType,
            )
        ) {
            throw new UnprocessableEntityException(
                `Invalid sourceEvalType '${sourceEvalType}'. Allowed values: ${ALLOWED_EVALUATION_TYPES.join(', ')}`,
            );
        }

        if (
            !(ALLOWED_EVALUATION_TYPES as readonly string[]).includes(
                targetEvalType,
            )
        ) {
            throw new UnprocessableEntityException(
                `Invalid targetEvalType '${targetEvalType}'. Allowed values: ${ALLOWED_EVALUATION_TYPES.join(', ')}`,
            );
        }

        if (
            sourceEvalType === targetEvalType &&
            sourcePositionId === targetPositionId
        ) {
            throw new UnprocessableEntityException(
                'Cannot copy forms onto the same evaluation type and position config',
            );
        }

        const [sourcePosition, targetPosition] = await Promise.all([
            this.positionConfigRepo.findOneBy({
                POSITION_CONFIG_ID: sourcePositionId,
            }),
            this.positionConfigRepo.findOneBy({
                POSITION_CONFIG_ID: targetPositionId,
            }),
        ]);

        if (!sourcePosition) {
            throw new NotFoundException(
                `Source position config #${sourcePositionId} not found`,
            );
        }
        if (!targetPosition) {
            throw new NotFoundException(
                `Target position config #${targetPositionId} not found`,
            );
        }

        const tiersToCopy: string[] = [...BASE_TIERS];
        if (Number(targetPosition.HAS_SUBORDINATE) === 1) {
            tiersToCopy.push('SUBORDINATE');
        }

        const now = new Date();
        await this.dataSource.transaction(async (manager) => {
            for (const tier of tiersToCopy) {
                const sourceForm = await manager.findOneBy(
                    VOICE_EVALUATION_FORMS,
                    {
                        EVALUATION_TYPE: sourceEvalType,
                        POSITION_CONFIG_ID: sourcePositionId,
                        EVALUATOR_TYPE: tier,
                    },
                );

                const sourceItems = sourceForm
                    ? await manager.find(VOICE_FORM_ITEMS, {
                          where: { FORM_ID: sourceForm.FORM_ID },
                          order: {
                              SORT_ORDER: 'ASC',
                              FORM_ITEM_ID: 'ASC',
                          },
                      })
                    : [];

                let targetForm = await manager.findOneBy(
                    VOICE_EVALUATION_FORMS,
                    {
                        EVALUATION_TYPE: targetEvalType,
                        POSITION_CONFIG_ID: targetPositionId,
                        EVALUATOR_TYPE: tier,
                    },
                );

                if (targetForm) {
                    await manager.update(
                        VOICE_EVALUATION_FORMS,
                        { FORM_ID: targetForm.FORM_ID },
                        {
                            STATUS: sourceForm?.STATUS ?? targetForm.STATUS,
                            ALLOW_ADMIN_EDITING:
                                sourceForm?.ALLOW_ADMIN_EDITING ??
                                targetForm.ALLOW_ADMIN_EDITING,
                            UPDATED_BY: resolveVoiceActor(
                                actor,
                                targetForm.UPDATED_BY,
                            ),
                            UPDATED_AT: now,
                        },
                    );
                } else {
                    const resolvedActor = resolveVoiceActor(actor);
                    const entity = manager.create(VOICE_EVALUATION_FORMS, {
                        EVALUATION_TYPE: targetEvalType,
                        POSITION_CONFIG_ID: targetPositionId,
                        EVALUATOR_TYPE: tier,
                        STATUS: sourceForm?.STATUS ?? 'DRAFT',
                        ALLOW_ADMIN_EDITING:
                            sourceForm?.ALLOW_ADMIN_EDITING ?? 0,
                        CREATED_BY: resolvedActor,
                        CREATED_AT: now,
                        UPDATED_BY: resolvedActor,
                        UPDATED_AT: now,
                    });
                    targetForm = await manager.save(
                        VOICE_EVALUATION_FORMS,
                        entity,
                    );
                }

                await manager.delete(VOICE_FORM_ITEMS, {
                    FORM_ID: targetForm.FORM_ID,
                });

                if (sourceItems.length > 0) {
                    const copiedItems = sourceItems.map((item, index) =>
                        manager.create(VOICE_FORM_ITEMS, {
                            FORM_ID: targetForm.FORM_ID,
                            QUESTION_ID: item.QUESTION_ID,
                            SORT_ORDER: index + 1,
                            IS_REQUIRED: item.IS_REQUIRED,
                        }),
                    );
                    await manager.save(VOICE_FORM_ITEMS, copiedItems);
                }
            }
        });

        return {
            copied_tiers: tiersToCopy,
            count: tiersToCopy.length,
        };
    }

    private async attachItems(
        forms: VOICE_EVALUATION_FORMS[],
    ): Promise<FormResponse[]> {
        if (forms.length === 0) {
            return [];
        }

        const formIds = forms.map((f) => f.FORM_ID);
        const items = await this.formItemRepo.find({
            where: { FORM_ID: In(formIds) },
            order: {
                SORT_ORDER: 'ASC',
                FORM_ITEM_ID: 'ASC',
            },
        });

        const itemsMap = new Map<number, VOICE_FORM_ITEMS[]>();
        for (const item of items) {
            const list = itemsMap.get(item.FORM_ID) ?? [];
            list.push(item);
            itemsMap.set(item.FORM_ID, list);
        }

        return forms.map((form) => ({
            ...form,
            ITEMS: itemsMap.get(form.FORM_ID) ?? [],
        }));
    }
}
