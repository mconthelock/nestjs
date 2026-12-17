import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_CATEGORY } from 'src/common/Entities/gpreport/table/UNIFORM_CATEGORY.entity';
import { CreateUniformCategoryDto, UpdateUniformCategoryDto } from './dto/category.dto';

@Injectable()
export class UniformCategoryRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    findAll(catowner?: string) {
        const owner = String(catowner ?? '').trim();
        return this.getRepository(UNIFORM_CATEGORY).find({
            where: owner ? { CATOWNER: owner } : undefined,
            order: {
                CATSEQ: 'ASC',
                CATID: 'ASC',
            },
        });
    }

    async createCategoryWithProducts(data: CreateUniformCategoryDto) {
        const catRepo = this.getRepository(UNIFORM_CATEGORY);
        const uniformRepo = this.getRepository(UNIFORM);

        const productItems = Array.isArray(data.PRODUCTS) ? data.PRODUCTS : [];
        if (productItems.length > 0) {
            const seenSizes = new Set<string>();
            for (const item of productItems) {
                const normalizedSize = String(item.PROD_SIZES ?? '').trim().toUpperCase();
                if (!normalizedSize) {
                    throw new BadRequestException('กรุณาระบุขนาดสินค้าให้ครบถ้วน');
                }
                if (seenSizes.has(normalizedSize)) {
                    throw new BadRequestException(`ขนาดสินค้า "${item.PROD_SIZES}" ซ้ำกัน`);
                }
                seenSizes.add(normalizedSize);
            }
        }

        const catMaxRaw = await catRepo
            .createQueryBuilder('cat')
            .select('MAX(cat.CATID)', 'MAX_ID')
            .addSelect('MAX(cat.CATSEQ)', 'MAX_SEQ')
            .getRawOne();

        const nextCatId = Number(catMaxRaw?.MAX_ID ?? catMaxRaw?.max_id ?? 0) + 1;
        const nextSeq = Number(catMaxRaw?.MAX_SEQ ?? catMaxRaw?.max_seq ?? 0) + 1;

        const categoryPayload: Partial<UNIFORM_CATEGORY> = {
            CATID: nextCatId,
            CATNAME: data.CATNAME,
            CATDESC: data.CATDESC,
            CATANNUAL: data.CATANNUAL ?? '0',
            CATIMAGE: data.CATIMAGE ?? '',
            CATUNIT: data.CATUNIT ?? '',
            CATMETER: data.CATMETER ?? '',
            CATSEQ: data.CATSEQ ?? nextSeq,
            CATGROUP: data.CATGROUP ?? '',
            CATOWNER: '1',
            CATREMARK: data.CATREMARK ?? '',
        };

        await catRepo.insert(categoryPayload);

        const createdProducts: Partial<UNIFORM>[] = [];
        if (productItems.length > 0) {
            const prodIdRaw = await uniformRepo
                .createQueryBuilder('u')
                .select('MAX(u.PROD_ID)', 'MAX_ID')
                .getRawOne();
            const prodCodeRaw = await uniformRepo
                .createQueryBuilder('u')
                .select('MAX(TO_NUMBER(SUBSTR(u.PROD_CODE, -5)))', 'MAX_CODE')
                .where("u.PROD_CODE LIKE 'GPUNI%'")
                .getRawOne();

            let nextProdId = Number(prodIdRaw?.MAX_ID ?? prodIdRaw?.max_id ?? 0) + 1;
            let nextCodeNum = Number(prodCodeRaw?.MAX_CODE ?? prodCodeRaw?.max_code ?? 0) + 1;
            const now = new Date();
            const updateBy = String(data.UPDATE_BY ?? '').trim();

            for (const item of productItems) {
                const prodPayload: Partial<UNIFORM> = {
                    PROD_ID: nextProdId++,
                    PROD_CODE: `GPUNI${String(nextCodeNum++).padStart(5, '0')}`,
                    PROD_CATEGORY: nextCatId,
                    PROD_SIZES: String(item.PROD_SIZES).trim(),
                    PROD_WIDTH: item.PROD_WIDTH ?? '',
                    PROD_HEIGHT: item.PROD_HEIGHT ?? '',
                    PROD_PRICE: item.PROD_PRICE ?? 0,
                    PROD_REMAIN: item.PROD_REMAIN ?? 0,
                    PROD_MIN: item.PROD_MIN ?? 0,
                    PROD_ALOC: 0,
                    PROD_STATUS: '1',
                    PROD_TYPE: item.PROD_TYPE ?? '1',
                    UPDATE_BY: updateBy,
                    UPDATE_DATE: now,
                };
                await uniformRepo.insert(prodPayload);
                createdProducts.push(prodPayload);
            }
        }

        const savedCategory = await catRepo.findOne({ where: { CATID: nextCatId } });
        return {
            ...(savedCategory ?? categoryPayload),
            products: createdProducts,
        };
    }

    async updateCategory(data: UpdateUniformCategoryDto) {
        const catRepo = this.getRepository(UNIFORM_CATEGORY);
        const existing = await catRepo.findOne({
            where: { CATID: data.CATID },
        });
        if (!existing) {
            throw new BadRequestException('Category not found');
        }
        if (String(existing.CATOWNER ?? '').trim() !== '1') {
            throw new BadRequestException('อนุญาตให้แก้ไขเฉพาะหมวดหมู่ที่ CATOWNER = 1 เท่านั้น');
        }

        const { CATID, ...rest } = data;
        const updatePayload: Partial<UNIFORM_CATEGORY> = {};
        for (const [key, value] of Object.entries(rest)) {
            if (value !== undefined) {
                (updatePayload as Record<string, unknown>)[key] = value;
            }
        }
        updatePayload.CATOWNER = '1';

        await catRepo.update({ CATID }, updatePayload);
        return catRepo.findOne({ where: { CATID } });
    }
}
