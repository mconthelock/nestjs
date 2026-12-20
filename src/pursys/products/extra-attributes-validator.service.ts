import { BadRequestException, Injectable } from '@nestjs/common';
import { CategoryAttributesService } from '../categories/category-attributes.service';
import {
    AttributeDataType,
    OptionSource,
} from 'src/common/Entities/pursys/table/CATEGORY_ATTRIBUTES.entity';
import { ProductExtraAttributes } from 'src/common/Entities/pursys/table/PRODUCTS.entity';

@Injectable()
export class ExtraAttributesValidatorService {
    constructor(
        private readonly categoryAttributesService: CategoryAttributesService,
    ) {}

    normalizeObject(raw: unknown): ProductExtraAttributes {
        if (raw === null || raw === undefined) {
            return {};
        }
        if (typeof raw === 'string') {
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    return { ...parsed };
                }
            } catch {
                throw new BadRequestException('EXTRA_ATTRIBUTES must be a valid JSON object');
            }
            throw new BadRequestException('EXTRA_ATTRIBUTES must be a JSON object');
        }
        if (typeof raw === 'object' && !Array.isArray(raw)) {
            return { ...(raw as Record<string, unknown>) };
        }
        throw new BadRequestException('EXTRA_ATTRIBUTES must be a plain object');
    }

    async validateAndMerge(
        categoryId: number | null | undefined,
        incomingRaw: unknown,
        existingRaw?: unknown,
    ): Promise<ProductExtraAttributes> {
        const incoming = this.normalizeObject(incomingRaw);
        const existing = existingRaw ? this.normalizeObject(existingRaw) : undefined;

        const merged: ProductExtraAttributes = { ...incoming };

        // Always preserve existing legacy_tracking on updates so accounting traceability is never lost
        if (existing?.legacy_tracking !== undefined) {
            merged.legacy_tracking = existing.legacy_tracking;
        }

        if (categoryId == null) {
            return merged;
        }

        const resolvedAttrs =
            await this.categoryAttributesService.getResolvedAttributes(categoryId);

        const errors: string[] = [];

        for (const attr of resolvedAttrs) {
            const val = merged[attr.NAME];
            const isEmpty = val === undefined || val === null || val === '';

            if (attr.IS_REQUIRED && isEmpty) {
                errors.push(`Attribute '${attr.NAME}' is required`);
                continue;
            }

            if (isEmpty) {
                continue;
            }

            if (attr.DATA_TYPE === AttributeDataType.NUMBER) {
                const num = Number(val);
                if (typeof val === 'boolean' || !Number.isFinite(num)) {
                    errors.push(`Attribute '${attr.NAME}' must be a valid number`);
                    continue;
                }
                merged[attr.NAME] = num;
            } else if (attr.DATA_TYPE === AttributeDataType.TEXT) {
                if (typeof val === 'object') {
                    errors.push(`Attribute '${attr.NAME}' must be text`);
                    continue;
                }
                merged[attr.NAME] = String(val);
            } else if (attr.DATA_TYPE === AttributeDataType.OPTION) {
                const strVal = String(val);
                if (attr.OPTION_SOURCE === OptionSource.FIXED) {
                    const allowed = attr.RESOLVED_OPTIONS.map((o) => o.value);
                    if (allowed.length > 0 && !allowed.includes(strVal)) {
                        errors.push(
                            `Attribute '${attr.NAME}' must be one of: ${allowed.join(', ')}`,
                        );
                        continue;
                    }
                } else if (attr.OPTION_SOURCE === OptionSource.FUNCTION) {
                    const allowed = attr.RESOLVED_OPTIONS.map((o) => o.value);
                    if (allowed.length > 0 && !allowed.includes(strVal)) {
                        errors.push(
                            `Attribute '${attr.NAME}' value '${strVal}' is not in allowed options from '${attr.FUNCTION_NAME}'`,
                        );
                        continue;
                    }
                }
                merged[attr.NAME] = strVal;
            }
        }

        if (errors.length > 0) {
            throw new BadRequestException({
                message: 'Invalid EXTRA_ATTRIBUTES',
                errors,
            });
        }

        return merged;
    }
}
