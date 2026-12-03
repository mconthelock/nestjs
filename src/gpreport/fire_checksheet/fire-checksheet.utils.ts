import { BadRequestException, ConflictException, InternalServerErrorException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidateBy } from 'class-validator';
import { QueryFailedError } from 'typeorm';

export function numberInput(value: unknown): unknown {
    return typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)
        ? Number(value) : value;
}

export function fixedChar(value: unknown, width: number): unknown {
    if (typeof value !== 'string' || value === '') return value;
    const size = Buffer.byteLength(value, 'utf8');
    return size <= width ? value + ' '.repeat(width - size) : value;
}

export function MaxBytes(length: number): PropertyDecorator {
    return ValidateBy({
        name: 'maxBytes',
        constraints: [length],
        validator: {
            validate: value => typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= length,
            defaultMessage: args => `${args.property} must not exceed ${args.constraints[0]} UTF-8 bytes`,
        },
    });
}

export async function validateDto<T extends object>(type: new () => T, input: T): Promise<T> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw new BadRequestException('INVALID_FIRE_CHECKSHEET_INPUT');
    }
    const values = Object.fromEntries(Object.entries(input).map(([key, value]) => {
        if (value instanceof Date && Number.isNaN(value.getTime())) {
            throw new BadRequestException('INVALID_DATE_VALUE');
        }
        return [key, value instanceof Date ? value.toISOString() : value];
    }));
    const dto = plainToInstance(type, values);
    const errors = await validate(dto, { whitelist: true, forbidUnknownValues: true });
    if (errors.length) {
        throw new BadRequestException(errors.flatMap(error => Object.values(error.constraints ?? {})));
    }
    for (const [key, value] of Object.entries(dto)) {
        if (value === undefined) delete (dto as Record<string, unknown>)[key];
    }
    return dto;
}

export function entityData<T>(input: object, dateFields: readonly string[] = []): T {
    const data: Record<string, unknown> = { ...input };
    for (const field of dateFields) {
        if (typeof data[field] === 'string') data[field] = new Date(data[field] as string);
    }
    return data as T;
}

export function requireChanges(input: object) {
    if (!Object.values(input).some(value => value !== undefined)) {
        throw new BadRequestException('NO_FIELDS_TO_UPDATE');
    }
}

export function requireSearchValues(input: object) {
    if (Object.values(input).some(value => value === null)) {
        throw new BadRequestException('NULL_SEARCH_FILTER_NOT_SUPPORTED');
    }
}

export async function database<T>(work: () => Promise<T>): Promise<T> {
    try {
        return await work();
    } catch (error) {
        const driver = error?.driverError ?? error;
        if (driver?.errorNum === 1 || driver?.code === 'ORA-00001') {
            throw new ConflictException('FIRE_CHECKSHEET_DUPLICATE_RECORD');
        }
        if (driver?.errorNum === 2291 || driver?.code === 'ORA-02291') {
            throw new ConflictException('FIRE_CHECKSHEET_REFERENCED_RECORD_NOT_FOUND');
        }
        if (driver?.errorNum === 2292 || driver?.code === 'ORA-02292') {
            throw new ConflictException('FIRE_CHECKSHEET_RECORD_IN_USE');
        }
        if ([1400, 2290, 12899, 1438].includes(driver?.errorNum)) {
            throw new BadRequestException('FIRE_CHECKSHEET_CONSTRAINT_VIOLATION');
        }
        if (error instanceof QueryFailedError) {
            throw new InternalServerErrorException('FIRE_CHECKSHEET_DATABASE_ERROR');
        }
        throw error;
    }
}
