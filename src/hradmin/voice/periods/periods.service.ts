import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';

import { VOICE_EVALUATION_PERIODS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_PERIODS.entity';
import { resolveVoiceActor } from '../shared/voice-audit.util';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';

import { CreatePeriodDto } from './dto/create-period.dto';
import { UpdatePeriodDto } from './dto/update-period.dto';
import { UpdatePeriodStatusDto } from './dto/update-period-status.dto';

const VALID_EVALUATION_TYPES = ['360', 'HR'] as const;
const VALID_STATUSES = ['DRAFT', 'ACTIVE', 'CLOSED'] as const;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface FindPeriodsFilter {
    year?: number;
    evaluationType?: string;
    status?: string;
}

@Injectable()
export class PeriodsService {
    constructor(
        @InjectRepository(VOICE_EVALUATION_PERIODS, 'datacenterConnection')
        private readonly periodRepo: Repository<VOICE_EVALUATION_PERIODS>,
        @InjectRepository(VOICE_PERIOD_EVALUATEES, 'datacenterConnection')
        private readonly periodEvaluateeRepo: Repository<VOICE_PERIOD_EVALUATEES>,
    ) {}

    async findAll(
        filter?: FindPeriodsFilter,
    ): Promise<VOICE_EVALUATION_PERIODS[]> {
        const where: FindOptionsWhere<VOICE_EVALUATION_PERIODS> = {};

        if (
            filter?.year !== undefined &&
            Number.isInteger(filter.year) &&
            !Number.isNaN(filter.year)
        ) {
            where.EVAL_YEAR = filter.year;
        }
        if (filter?.evaluationType) {
            where.EVALUATION_TYPE = filter.evaluationType.trim().toUpperCase();
        }
        if (filter?.status) {
            where.STATUS = filter.status.trim().toUpperCase();
        }

        return this.periodRepo.find({
            where,
            order: {
                EVAL_YEAR: 'DESC',
                START_DATE: 'DESC',
                PERIOD_ID: 'DESC',
            },
        });
    }

    async create(
        dto: CreatePeriodDto,
        actor?: string,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const periodCode = this.normalizeCode(dto.PERIOD_CODE);
        const periodName = this.normalizeName(dto.PERIOD_NAME);
        const evaluationType = this.validateEvaluationType(dto.EVALUATION_TYPE);
        const status = this.validateStatus(dto.STATUS ?? 'DRAFT');

        const startDate = this.parseRequiredDate(dto.START_DATE, 'START_DATE');
        const endDate = this.parseRequiredDate(dto.END_DATE, 'END_DATE');
        const nominationStartDate = this.parseOptionalDate(
            dto.NOMINATION_START_DATE,
            'NOMINATION_START_DATE',
        );
        const nominationEndDate = this.parseOptionalDate(
            dto.NOMINATION_END_DATE,
            'NOMINATION_END_DATE',
        );
        const resultAnnounceDate = this.parseOptionalDate(
            dto.RESULT_ANNOUNCE_DATE,
            'RESULT_ANNOUNCE_DATE',
        );

        this.validateDateRules({
            startDate,
            endDate,
            nominationStartDate,
            nominationEndDate,
            resultAnnounceDate,
        });

        const duplicate = await this.periodRepo.findOneBy({
            PERIOD_CODE: periodCode,
        });
        if (duplicate) {
            throw new ConflictException(
                `รหัสรอบการประเมิน ${periodCode} มีอยู่ในระบบแล้ว`,
            );
        }

        const now = new Date();
        const createdBy = resolveVoiceActor(dto.CREATED_BY, actor);
        const updatedBy = resolveVoiceActor(dto.UPDATED_BY, actor, createdBy);

        const entity = this.periodRepo.create({
            PERIOD_CODE: periodCode,
            PERIOD_NAME: periodName,
            EVALUATION_TYPE: evaluationType,
            EVAL_YEAR: dto.EVAL_YEAR,
            DESCRIPTION: this.normalizeOptionalString(dto.DESCRIPTION),
            NOMINATION_START_DATE: nominationStartDate,
            NOMINATION_END_DATE: nominationEndDate,
            START_DATE: startDate,
            END_DATE: endDate,
            RESULT_ANNOUNCE_DATE: resultAnnounceDate,
            REMIND_BEFORE_DAYS: dto.REMIND_BEFORE_DAYS ?? 3,
            ALLOW_DRAFT: dto.ALLOW_DRAFT ?? 1,
            ALLOW_EDIT_BEFORE_CLOSE: dto.ALLOW_EDIT_BEFORE_CLOSE ?? 1,
            AUTO_NOTIFY: dto.AUTO_NOTIFY ?? 1,
            MIN_ANON_RESPONDENTS: dto.MIN_ANON_RESPONDENTS ?? 3,
            STATUS: status,
            CREATED_BY: createdBy,
            CREATED_AT: dto.CREATED_AT ?? now,
            UPDATED_BY: updatedBy,
            UPDATED_AT: dto.UPDATED_AT ?? now,
        });

        return this.periodRepo.save(entity);
    }

    async update(
        id: number,
        dto: UpdatePeriodDto,
        actor?: string,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const existing = await this.periodRepo.findOneBy({ PERIOD_ID: id });
        if (!existing) {
            throw new NotFoundException('ไม่พบรอบการประเมินที่ต้องการแก้ไข');
        }

        const periodCode =
            dto.PERIOD_CODE !== undefined
                ? this.normalizeCode(dto.PERIOD_CODE)
                : existing.PERIOD_CODE;
        const periodName =
            dto.PERIOD_NAME !== undefined
                ? this.normalizeName(dto.PERIOD_NAME)
                : existing.PERIOD_NAME;
        const evaluationType =
            dto.EVALUATION_TYPE !== undefined
                ? this.validateEvaluationType(dto.EVALUATION_TYPE)
                : existing.EVALUATION_TYPE;
        const status =
            dto.STATUS !== undefined
                ? this.validateStatus(dto.STATUS)
                : existing.STATUS;

        if (periodCode !== existing.PERIOD_CODE) {
            const duplicate = await this.periodRepo.findOneBy({
                PERIOD_CODE: periodCode,
            });
            if (duplicate && duplicate.PERIOD_ID !== id) {
                throw new ConflictException(
                    'รหัสรอบการประเมินซ้ำกับรายการอื่นในระบบ',
                );
            }
        }

        const startDate =
            dto.START_DATE !== undefined
                ? this.parseRequiredDate(dto.START_DATE, 'START_DATE')
                : this.parseRequiredDate(existing.START_DATE, 'START_DATE');
        const endDate =
            dto.END_DATE !== undefined
                ? this.parseRequiredDate(dto.END_DATE, 'END_DATE')
                : this.parseRequiredDate(existing.END_DATE, 'END_DATE');
        const nominationStartDate =
            dto.NOMINATION_START_DATE !== undefined
                ? this.parseOptionalDate(
                      dto.NOMINATION_START_DATE,
                      'NOMINATION_START_DATE',
                  )
                : this.parseOptionalDate(
                      existing.NOMINATION_START_DATE,
                      'NOMINATION_START_DATE',
                  );
        const nominationEndDate =
            dto.NOMINATION_END_DATE !== undefined
                ? this.parseOptionalDate(
                      dto.NOMINATION_END_DATE,
                      'NOMINATION_END_DATE',
                  )
                : this.parseOptionalDate(
                      existing.NOMINATION_END_DATE,
                      'NOMINATION_END_DATE',
                  );
        const resultAnnounceDate =
            dto.RESULT_ANNOUNCE_DATE !== undefined
                ? this.parseOptionalDate(
                      dto.RESULT_ANNOUNCE_DATE,
                      'RESULT_ANNOUNCE_DATE',
                  )
                : this.parseOptionalDate(
                      existing.RESULT_ANNOUNCE_DATE,
                      'RESULT_ANNOUNCE_DATE',
                  );

        this.validateDateRules({
            startDate,
            endDate,
            nominationStartDate,
            nominationEndDate,
            resultAnnounceDate,
        });

        const updatePayload: Partial<VOICE_EVALUATION_PERIODS> = {
            PERIOD_CODE: periodCode,
            PERIOD_NAME: periodName,
            EVALUATION_TYPE: evaluationType,
            EVAL_YEAR: dto.EVAL_YEAR ?? existing.EVAL_YEAR,
            DESCRIPTION:
                dto.DESCRIPTION !== undefined
                    ? this.normalizeOptionalString(dto.DESCRIPTION)
                    : existing.DESCRIPTION,
            NOMINATION_START_DATE: nominationStartDate,
            NOMINATION_END_DATE: nominationEndDate,
            START_DATE: startDate,
            END_DATE: endDate,
            RESULT_ANNOUNCE_DATE: resultAnnounceDate,
            REMIND_BEFORE_DAYS:
                dto.REMIND_BEFORE_DAYS ?? existing.REMIND_BEFORE_DAYS,
            ALLOW_DRAFT: dto.ALLOW_DRAFT ?? existing.ALLOW_DRAFT,
            ALLOW_EDIT_BEFORE_CLOSE:
                dto.ALLOW_EDIT_BEFORE_CLOSE ?? existing.ALLOW_EDIT_BEFORE_CLOSE,
            AUTO_NOTIFY: dto.AUTO_NOTIFY ?? existing.AUTO_NOTIFY,
            MIN_ANON_RESPONDENTS:
                dto.MIN_ANON_RESPONDENTS ?? existing.MIN_ANON_RESPONDENTS,
            STATUS: status,
            UPDATED_BY: resolveVoiceActor(dto.UPDATED_BY, actor, existing.UPDATED_BY),
            UPDATED_AT: dto.UPDATED_AT ?? new Date(),
        };

        await this.periodRepo.update({ PERIOD_ID: id }, updatePayload);
        return this.periodRepo.findOneBy({ PERIOD_ID: id });
    }

    async updateStatus(
        id: number,
        dto: UpdatePeriodStatusDto,
        actor?: string,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const existing = await this.periodRepo.findOneBy({ PERIOD_ID: id });
        if (!existing) {
            throw new NotFoundException(
                'ไม่พบรอบการประเมินที่ต้องการเปลี่ยนสถานะ',
            );
        }

        const status = this.validateStatus(dto.STATUS);

        await this.periodRepo.update(
            { PERIOD_ID: id },
            {
                STATUS: status,
                UPDATED_BY: resolveVoiceActor(dto.UPDATED_BY, actor, existing.UPDATED_BY),
                UPDATED_AT: dto.UPDATED_AT ?? new Date(),
            },
        );

        return this.periodRepo.findOneBy({ PERIOD_ID: id });
    }

    async remove(id: number): Promise<{ deleted: true; PERIOD_ID: number }> {
        const existing = await this.periodRepo.findOneBy({ PERIOD_ID: id });
        if (!existing) {
            throw new NotFoundException('ไม่พบรอบการประเมินที่ต้องการลบ');
        }

        const evaluateeCount = await this.periodEvaluateeRepo.countBy({
            PERIOD_ID: id,
        });
        if (evaluateeCount > 0) {
            throw new ConflictException(
                'ไม่สามารถลบรอบการประเมินนี้ได้ เนื่องจากมีรายชื่อผู้ถูกประเมินหรือข้อมูลการประเมินอ้างอิงอยู่',
            );
        }

        await this.periodRepo.delete({ PERIOD_ID: id });
        return { deleted: true, PERIOD_ID: id };
    }

    async duplicate(
        id: number,
        actor?: string,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const source = await this.periodRepo.findOneBy({ PERIOD_ID: id });
        if (!source) {
            throw new NotFoundException(
                'ไม่พบรอบการประเมินต้นทางที่ต้องการทำสำเนา',
            );
        }

        const newCode = await this.generateUniqueCopyCode(source.PERIOD_CODE);
        const copySuffix = ' (สำเนา)';
        const baseName = (source.PERIOD_NAME || '').trim();
        const maxBaseNameLen = 250 - copySuffix.length;
        const newName = `${baseName.slice(0, maxBaseNameLen)}${copySuffix}`;

        const now = new Date();
        const createdBy = resolveVoiceActor(actor, source.CREATED_BY);

        const entity = this.periodRepo.create({
            PERIOD_CODE: newCode,
            PERIOD_NAME: newName,
            EVALUATION_TYPE: source.EVALUATION_TYPE,
            EVAL_YEAR: source.EVAL_YEAR,
            DESCRIPTION: source.DESCRIPTION ?? null,
            NOMINATION_START_DATE: source.NOMINATION_START_DATE ?? null,
            NOMINATION_END_DATE: source.NOMINATION_END_DATE ?? null,
            START_DATE: source.START_DATE,
            END_DATE: source.END_DATE,
            RESULT_ANNOUNCE_DATE: source.RESULT_ANNOUNCE_DATE ?? null,
            REMIND_BEFORE_DAYS: source.REMIND_BEFORE_DAYS ?? 3,
            ALLOW_DRAFT: source.ALLOW_DRAFT ?? 1,
            ALLOW_EDIT_BEFORE_CLOSE: source.ALLOW_EDIT_BEFORE_CLOSE ?? 1,
            AUTO_NOTIFY: source.AUTO_NOTIFY ?? 1,
            MIN_ANON_RESPONDENTS: source.MIN_ANON_RESPONDENTS ?? 3,
            STATUS: 'DRAFT',
            CREATED_BY: createdBy,
            CREATED_AT: now,
            UPDATED_BY: createdBy,
            UPDATED_AT: now,
        });

        return this.periodRepo.save(entity);
    }

    private normalizeCode(code: string): string {
        const normalized = code?.trim().toUpperCase();
        if (!normalized) {
            throw new UnprocessableEntityException('PERIOD_CODE is required');
        }
        if (normalized.length > 50) {
            throw new UnprocessableEntityException(
                'PERIOD_CODE must not exceed 50 characters',
            );
        }
        return normalized;
    }

    private normalizeName(name: string): string {
        const normalized = name?.trim();
        if (!normalized) {
            throw new UnprocessableEntityException('PERIOD_NAME is required');
        }
        if (normalized.length > 250) {
            throw new UnprocessableEntityException(
                'PERIOD_NAME must not exceed 250 characters',
            );
        }
        return normalized;
    }

    private normalizeOptionalString(value?: string | null): string | null {
        if (value === undefined || value === null) {
            return null;
        }
        const trimmed = value.trim();
        return trimmed === '' ? null : trimmed;
    }

    private validateEvaluationType(value: string): string {
        const normalized = value?.trim().toUpperCase();
        if (
            !VALID_EVALUATION_TYPES.includes(
                normalized as (typeof VALID_EVALUATION_TYPES)[number],
            )
        ) {
            throw new UnprocessableEntityException(
                'EVALUATION_TYPE ต้องเป็น 360 หรือ HR เท่านั้น',
            );
        }
        return normalized;
    }

    private validateStatus(value: string): string {
        const normalized = value?.trim().toUpperCase();
        if (
            !VALID_STATUSES.includes(
                normalized as (typeof VALID_STATUSES)[number],
            )
        ) {
            throw new UnprocessableEntityException(
                'สถานะไม่ถูกต้อง ต้องเป็น DRAFT, ACTIVE หรือ CLOSED เท่านั้น',
            );
        }
        return normalized;
    }

    private parseRequiredDate(
        value: string | Date | null | undefined,
        fieldName: string,
    ): Date {
        const parsed = this.parseOptionalDate(value, fieldName);
        if (!parsed) {
            throw new UnprocessableEntityException(
                `ข้อมูลรอบการประเมินไม่ถูกต้อง กรุณาระบุ ${fieldName}`,
            );
        }
        return parsed;
    }

    private parseOptionalDate(
        value: string | Date | null | undefined,
        fieldName: string,
    ): Date | null {
        if (value === undefined || value === null) {
            return null;
        }
        if (value instanceof Date) {
            if (Number.isNaN(value.getTime())) {
                throw new UnprocessableEntityException(
                    `รูปแบบวันที่ของ ${fieldName} ไม่ถูกต้อง`,
                );
            }
            return new Date(
                Date.UTC(
                    value.getUTCFullYear(),
                    value.getUTCMonth(),
                    value.getUTCDate(),
                ),
            );
        }
        const trimmed = String(value).trim();
        if (!trimmed) {
            return null;
        }

        const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
        if (dateOnlyMatch) {
            const year = Number(dateOnlyMatch[1]);
            const month = Number(dateOnlyMatch[2]);
            const day = Number(dateOnlyMatch[3]);
            const dt = new Date(Date.UTC(year, month - 1, day));
            if (
                dt.getUTCFullYear() !== year ||
                dt.getUTCMonth() !== month - 1 ||
                dt.getUTCDate() !== day
            ) {
                throw new UnprocessableEntityException(
                    `รูปแบบวันที่ของ ${fieldName} ไม่ถูกต้อง`,
                );
            }
            return dt;
        }

        const parsed = new Date(trimmed);
        if (Number.isNaN(parsed.getTime())) {
            throw new UnprocessableEntityException(
                `รูปแบบวันที่ของ ${fieldName} ไม่ถูกต้อง`,
            );
        }
        return new Date(
            Date.UTC(
                parsed.getUTCFullYear(),
                parsed.getUTCMonth(),
                parsed.getUTCDate(),
            ),
        );
    }

    private validateDateRules(dates: {
        startDate: Date;
        endDate: Date;
        nominationStartDate: Date | null;
        nominationEndDate: Date | null;
        resultAnnounceDate: Date | null;
    }): void {
        if (dates.endDate.getTime() < dates.startDate.getTime()) {
            throw new UnprocessableEntityException(
                'END_DATE ต้องมากกว่าหรือเท่ากับ START_DATE',
            );
        }

        const hasNomStart = dates.nominationStartDate !== null;
        const hasNomEnd = dates.nominationEndDate !== null;
        if (hasNomStart !== hasNomEnd) {
            throw new UnprocessableEntityException(
                'NOMINATION_START_DATE และ NOMINATION_END_DATE ต้องกรอกคู่กันหรือเว้นว่างคู่กัน',
            );
        }
        if (
            dates.nominationStartDate &&
            dates.nominationEndDate &&
            dates.nominationEndDate.getTime() <
                dates.nominationStartDate.getTime()
        ) {
            throw new UnprocessableEntityException(
                'NOMINATION_END_DATE ต้องมากกว่าหรือเท่ากับ NOMINATION_START_DATE',
            );
        }

        if (
            dates.resultAnnounceDate &&
            dates.resultAnnounceDate.getTime() < dates.startDate.getTime()
        ) {
            throw new UnprocessableEntityException(
                'RESULT_ANNOUNCE_DATE ต้องมากกว่าหรือเท่ากับ START_DATE',
            );
        }
    }

    private async generateUniqueCopyCode(sourceCode: string): Promise<string> {
        const base = (sourceCode || 'PERIOD').trim().toUpperCase();
        for (let i = 1; i <= 1000; i++) {
            const suffix = i === 1 ? '-COPY' : `-COPY-${i}`;
            const candidate = `${base.slice(0, 50 - suffix.length)}${suffix}`;
            const exists = await this.periodRepo.findOneBy({
                PERIOD_CODE: candidate,
            });
            if (!exists) {
                return candidate;
            }
        }
        const fallbackSuffix = `-${Date.now().toString().slice(-8)}`;
        return `${base.slice(0, 50 - fallbackSuffix.length)}${fallbackSuffix}`;
    }
}
