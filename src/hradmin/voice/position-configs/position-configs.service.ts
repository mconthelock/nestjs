import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { VOICE_ASSIGNMENTS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENTS.entity';
import { VOICE_EVALUATION_FORMS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_FORMS.entity';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';
import { VOICE_POSITION_CONFIGS } from 'src/common/Entities/hradmin/table/VOICE_POSITION_CONFIGS.entity';
import { resolveVoiceActor } from '../shared/voice-audit.util';

import { CreatePositionConfigDto } from './dto/create-position-config.dto';
import { UpdatePositionConfigDto } from './dto/update-position-config.dto';

@Injectable()
export class PositionConfigsService {
    constructor(
        @InjectRepository(VOICE_POSITION_CONFIGS, 'datacenterConnection')
        private readonly positionConfigRepo: Repository<VOICE_POSITION_CONFIGS>,
        @InjectRepository(VOICE_EVALUATION_FORMS, 'datacenterConnection')
        private readonly evaluationFormRepo: Repository<VOICE_EVALUATION_FORMS>,
        @InjectRepository(VOICE_ASSIGNMENTS, 'datacenterConnection')
        private readonly assignmentRepo: Repository<VOICE_ASSIGNMENTS>,
        @InjectRepository(VOICE_PERIOD_EVALUATEES, 'datacenterConnection')
        private readonly periodEvaluateeRepo: Repository<VOICE_PERIOD_EVALUATEES>,
        @InjectDataSource('datacenterConnection')
        private readonly dataSource: DataSource,
    ) {}

    async findAll(): Promise<VOICE_POSITION_CONFIGS[]> {
        return this.positionConfigRepo.find({
            order: {
                POSITION_CODE: 'ASC',
                POSITION_CONFIG_ID: 'ASC',
            },
        });
    }

    async create(
        dto: CreatePositionConfigDto,
        actor?: string,
    ): Promise<VOICE_POSITION_CONFIGS> {
        const positionCode = dto.POSITION_CODE?.trim();
        const positionName = dto.POSITION_NAME?.trim();

        if (!positionCode) {
            throw new UnprocessableEntityException('POSITION_CODE is required');
        }
        if (!positionName) {
            throw new UnprocessableEntityException('POSITION_NAME is required');
        }

        const duplicate = await this.positionConfigRepo.findOneBy({
            POSITION_CODE: positionCode,
        });
        if (duplicate) {
            throw new ConflictException(
                `Position config with POSITION_CODE "${positionCode}" already exists`,
            );
        }

        const now = new Date();
        const createdBy = resolveVoiceActor(dto.CREATED_BY, actor);
        const updatedBy = resolveVoiceActor(dto.UPDATED_BY, actor, createdBy);

        const entity = this.positionConfigRepo.create({
            POSITION_CODE: positionCode,
            POSITION_NAME: positionName,
            HAS_SUBORDINATE: dto.HAS_SUBORDINATE ?? 0,
            IS_ACTIVE: dto.IS_ACTIVE ?? 1,
            CREATED_BY: createdBy,
            CREATED_AT: dto.CREATED_AT ?? now,
            UPDATED_BY: updatedBy,
            UPDATED_AT: dto.UPDATED_AT ?? now,
        });

        return this.positionConfigRepo.save(entity);
    }

    async update(
        id: number,
        dto: UpdatePositionConfigDto,
        actor?: string,
    ): Promise<VOICE_POSITION_CONFIGS> {
        const existing = await this.positionConfigRepo.findOneBy({
            POSITION_CONFIG_ID: id,
        });
        if (!existing) {
            throw new NotFoundException(`Position config #${id} not found`);
        }

        const updatePayload: Partial<VOICE_POSITION_CONFIGS> = {
            UPDATED_BY: resolveVoiceActor(dto.UPDATED_BY, actor, existing.UPDATED_BY),
            UPDATED_AT: dto.UPDATED_AT ?? new Date(),
        };

        if (dto.POSITION_CODE !== undefined) {
            const positionCode = dto.POSITION_CODE.trim();
            if (!positionCode) {
                throw new UnprocessableEntityException(
                    'POSITION_CODE cannot be empty',
                );
            }
            if (positionCode !== existing.POSITION_CODE) {
                const duplicate = await this.positionConfigRepo.findOneBy({
                    POSITION_CODE: positionCode,
                });
                if (duplicate) {
                    throw new ConflictException(
                        `Position config with POSITION_CODE "${positionCode}" already exists`,
                    );
                }
            }
            updatePayload.POSITION_CODE = positionCode;
        }

        if (dto.POSITION_NAME !== undefined) {
            const positionName = dto.POSITION_NAME.trim();
            if (!positionName) {
                throw new UnprocessableEntityException(
                    'POSITION_NAME cannot be empty',
                );
            }
            updatePayload.POSITION_NAME = positionName;
        }

        if (dto.HAS_SUBORDINATE !== undefined) {
            updatePayload.HAS_SUBORDINATE = dto.HAS_SUBORDINATE;
        }

        if (dto.IS_ACTIVE !== undefined) {
            updatePayload.IS_ACTIVE = dto.IS_ACTIVE;
        }

        await this.positionConfigRepo.update(
            { POSITION_CONFIG_ID: id },
            updatePayload,
        );

        return this.positionConfigRepo.findOneBy({ POSITION_CONFIG_ID: id });
    }

    async remove(
        id: number,
    ): Promise<{ deleted: true; POSITION_CONFIG_ID: number }> {
        const existing = await this.positionConfigRepo.findOneBy({
            POSITION_CONFIG_ID: id,
        });
        if (!existing) {
            throw new NotFoundException(`Position config #${id} not found`);
        }

        const evaluateeCount = await this.periodEvaluateeRepo.countBy({
            POSITION_CONFIG_ID: id,
        });
        if (evaluateeCount > 0) {
            throw new ConflictException(
                `Cannot delete position config #${id} because it is referenced by ${evaluateeCount} evaluation period evaluatee record(s)`,
            );
        }

        const forms = await this.evaluationFormRepo.find({
            where: { POSITION_CONFIG_ID: id },
            select: ['FORM_ID'],
        });
        const formIds = forms.map((form) => form.FORM_ID);

        if (formIds.length > 0) {
            const assignmentCount = await this.assignmentRepo.countBy({
                FORM_ID: In(formIds),
            });
            if (assignmentCount > 0) {
                throw new ConflictException(
                    `Cannot delete position config #${id} because its forms are referenced by ${assignmentCount} evaluation assignment(s)`,
                );
            }
        }

        await this.dataSource.transaction(async (manager) => {
            if (formIds.length > 0) {
                await manager
                    .createQueryBuilder()
                    .delete()
                    .from(VOICE_FORM_ITEMS)
                    .where('FORM_ID IN (:...formIds)', { formIds })
                    .execute();

                await manager.delete(VOICE_EVALUATION_FORMS, {
                    POSITION_CONFIG_ID: id,
                });
            }

            await manager.delete(VOICE_POSITION_CONFIGS, {
                POSITION_CONFIG_ID: id,
            });
        });

        return { deleted: true, POSITION_CONFIG_ID: id };
    }
}
