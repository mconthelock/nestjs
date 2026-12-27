import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FiltersDto } from 'src/common/dto/filter.dto';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { PisFiles } from 'src/common/Entities/workload/table/pis-files.entity';
import { PisPages } from 'src/common/Entities/workload/table/pis-pages.entity';
import { PisLabel } from 'src/common/Entities/workload/views/pis-label.entity';
import { M008KP } from 'src/common/Entities/datacenter/table/M008KP.entity';

import { SearchPisFilesDto } from './dto/search-pis-file.dto';
import { CreatePisPagesDto } from './dto/create-pis-pages.dto';
import { CreatePisFilesDto } from './dto/create-pis-files.dto';
import { UpdatePisFilesDto } from './dto/update-pis-file.dto';
import { UpadatePisPagesDto } from './dto/update-pis-pages.dto';

@Injectable()
export class PisRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAllFiles(dto: SearchPisFilesDto) {
        const qb = await this.manager.createQueryBuilder(PisFiles, 'files');
        await applyDynamicFilters(qb, dto, 'files');
        return qb.getMany();
    }

    async findFilesByMonth(monthStart: Date, monthEndExclusive: Date) {
        return this.manager
            .createQueryBuilder(PisFiles, 'files')
            .where('files.CREATE_DATE >= :monthStart', { monthStart })
            .andWhere('files.CREATE_DATE < :monthEndExclusive', { monthEndExclusive })
            .orderBy('files.CREATE_DATE', 'DESC')
            .getMany();
    }

    async findPrintedFilesByDateRange(dayStart: Date, dayEndExclusive: Date) {
        return this.manager
            .createQueryBuilder(PisFiles, 'files')
            .where('files.FILE_STATUS = :status', { status: 3 })
            .andWhere('files.PRINTED_DATE >= :dayStart', { dayStart })
            .andWhere('files.PRINTED_DATE < :dayEndExclusive', { dayEndExclusive })
            .orderBy('files.PRINTED_DATE', 'ASC')
            .addOrderBy('files.FILES', 'ASC')
            .getMany();
    }

    async findUrgentLabelsByFileIds(fileIds: number[]) {
        if (!fileIds.length) {
            return [];
        }
        const CHUNK_SIZE = 500;
        const results: PisLabel[] = [];
        for (let i = 0; i < fileIds.length; i += CHUNK_SIZE) {
            const chunk = fileIds.slice(i, i + CHUNK_SIZE);
            const rows = await this.manager
                .createQueryBuilder(PisLabel, 'label')
                .where('label.FILES_ID IN (:...fileIds)', { fileIds: chunk })
                .andWhere('label.URGETNT > 0')
                .orderBy('label.FILES_ID', 'ASC')
                .addOrderBy('label.PAGE_NUM', 'ASC')
                .getMany();
            results.push(...rows);
        }
        return results;
    }

    async findPagesByFileIds(fileIds: number[]) {
        if (!fileIds.length) {
            return [];
        }
        const CHUNK_SIZE = 500;
        const results: PisPages[] = [];
        for (let i = 0; i < fileIds.length; i += CHUNK_SIZE) {
            const chunk = fileIds.slice(i, i + CHUNK_SIZE);
            const rows = await this.manager
                .createQueryBuilder(PisPages, 'pages')
                .where('pages.FILES_ID IN (:...fileIds)', { fileIds: chunk })
                .orderBy('pages.FILES_ID', 'ASC')
                .addOrderBy('pages.PAGE_NUM', 'ASC')
                .getMany();
            results.push(...rows);
        }
        return results;
    }

    async findAllPagess(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(PisPages, 'pages');
        this.applyFilters(qb, 'pages', dto, ['FILES_ID']);
        return qb.getMany();
    }

    async findAllLabel(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(PisLabel, 'lable');
        this.applyFilters(qb, 'lable', dto, ['FILES_ID']);
        return qb.getMany();
    }

    async createPrintedFile(
        fileData: CreatePisFilesDto,
        pagesData: Omit<CreatePisPagesDto, 'FILES_ID'>[],
    ) {
        return this.manager.transaction(async (em) => {
            const savedFile = await em.save(PisFiles, fileData);
            const pageEntities = pagesData.map((pageData) =>
                em.create(PisPages, {
                    ...pageData,
                    FILES_ID: savedFile.FILES,
                    PAGE_NUM: Number(pageData.PAGE_NUM),
                    PAGE_STATUS: pageData.PAGE_STATUS ?? '0',
                }),
            );

            const INSERT_CHUNK = 500;
            for (let i = 0; i < pageEntities.length; i += INSERT_CHUNK) {
                await em.insert(PisPages, pageEntities.slice(i, i + INSERT_CHUNK));
            }
            return savedFile;
        });
    }

    async updateFiles(fileData: UpdatePisFilesDto) {
        return await this.manager.update(PisFiles, { FILES: fileData.FILES }, fileData);
    }

    async markStuckPendingFilesAsError(): Promise<number> {
        const result = await this.manager
            .createQueryBuilder()
            .update(PisFiles)
            .set({
                FILE_STATUS: 4,
                PRINTED_DATE: null,
                FILE_PRINTEDPAGE: 0,
            })
            .where('FILE_STATUS = :status', { status: 0 })
            .execute();
        return result.affected ?? 0;
    }

    async bulkUpdateAllPages(filesId: number, patch: Partial<PisPages>) {
        return this.manager
            .createQueryBuilder()
            .update(PisPages)
            .set(patch)
            .where('FILES_ID = :filesId', { filesId })
            .execute();
    }

    async updatePages(
        pagesData: Array<
            Omit<UpadatePisPagesDto, 'FILES_ID' | 'PAGE_NUM'> &
                Pick<CreatePisPagesDto, 'FILES_ID' | 'PAGE_NUM'>
        >,
    ) {
        const updatePromises = pagesData.map((pageData) => {
            const { FILES_ID, PAGE_NUM, ...updateData } = pageData;
            return this.manager.update(PisPages, { FILES_ID, PAGE_NUM }, updateData);
        });
        await Promise.all(updatePromises);
        return { updated: updatePromises.length };
    }

    async deleteFiles(filesId: number) {
        return this.manager.transaction(async (em) => {
            const file = await em.delete(PisFiles, { FILES: filesId });
            const pages = await em.delete(PisPages, { FILES_ID: filesId });
            return { file, pages };
        });
    }

    async deletePages(pagesId: number) {
        return this.manager.delete(PisPages, { PAGE_ID: pagesId });
    }

    async Special(id: number) {
        return await this.manager.query(
            `
            select *
            from M008KP M
            left join PIS_PAGES P ON P.PAGE_MFGNO = M.M8K03
            left join PIS_FILES F ON F.FILES = P.FILES_ID
            where m8k01 = '2026104' and m8k02 = 'P1' and FILES = :id
        `,
            [id],
        );
    }
}
