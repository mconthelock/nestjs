import { DataSource } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FiltersDto } from 'src/common/dto/filter.dto';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { IdtagList } from '../../../common/Entities/workload/table/idtag-list.entity';
import { IdtagFiles } from '../../../common/Entities/workload/table/idtag-files.entity';
import { IdtagPages } from '../../../common/Entities/workload/table/idtag-pages.entity';
import { IdtagOrders } from '../../../common/Entities/workload/table/IDTAGS_ORDERS.entity';

import { IdtagImages } from '../../../common/Entities/workload/views/idtag-images.entity';
import { IdtagCnData } from '../../../common/Entities/workload/views/idtag-cndata.entity';
import { IdtagNcDetail } from '../../../common/Entities/workload/views/idtag-ncdetail.entity';
import { IdtagLabel } from '../../../common/Entities/workload/views/idtag-label.entity';

import { CreateIdtagFilesDto } from './dto/create-idtag-files.dto';
import { CreateIdtagPagesDto } from './dto/create-idtag-pages.dto';
import { SearchIdtagFilesDto } from './dto/search-idtag-file.dto';
import { UpdateIdtagFilesDto } from './dto/update-idtag-file.dto';
import { UpadateIdtagPagesDto } from './dto/update-idtag-pages.dto';

@Injectable()
export class IdTagRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAllList(dto?: FiltersDto) {
        const qb = this.manager.createQueryBuilder(IdtagList, 'L');
        if (dto) await this.applyFilters(qb, 'L', dto, ['MST_DIR', 'MST_FILE', 'MST_STATUS']);
        return qb.getMany();
    }

    async findAllFiles(dto: SearchIdtagFilesDto) {
        const qb = await this.manager.createQueryBuilder(IdtagFiles, 'files');
        await applyDynamicFilters(qb, dto, 'files');
        return qb.getMany();
    }

    async findFilesByMonth(monthStart: Date, monthEndExclusive: Date) {
        return this.manager
            .createQueryBuilder(IdtagFiles, 'files')
            .where('files.CREATE_DATE >= :monthStart', { monthStart })
            .andWhere('files.CREATE_DATE < :monthEndExclusive', { monthEndExclusive })
            .orderBy('files.CREATE_DATE', 'DESC')
            .getMany();
    }

    async findPrintedFilesByDateRange(dayStart: Date, dayEndExclusive: Date) {
        return this.manager
            .createQueryBuilder(IdtagFiles, 'files')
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
        const results: IdtagLabel[] = [];
        for (let i = 0; i < fileIds.length; i += CHUNK_SIZE) {
            const chunk = fileIds.slice(i, i + CHUNK_SIZE);
            const rows = await this.manager
                .createQueryBuilder(IdtagLabel, 'label')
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
        const results: IdtagPages[] = [];
        for (let i = 0; i < fileIds.length; i += CHUNK_SIZE) {
            const chunk = fileIds.slice(i, i + CHUNK_SIZE);
            const rows = await this.manager
                .createQueryBuilder(IdtagPages, 'pages')
                .where('pages.FILES_ID IN (:...fileIds)', { fileIds: chunk })
                .orderBy('pages.FILES_ID', 'ASC')
                .addOrderBy('pages.PAGE_NUM', 'ASC')
                .getMany();
            results.push(...rows);
        }
        return results;
    }

    async findExistingTagsBySchedule(
        schdNumber: string,
        schdChar: string,
        schdp: string,
        excludeFilesId?: number,
    ): Promise<Set<string>> {
        const qb = this.manager
            .createQueryBuilder(IdtagPages, 'p')
            .select('DISTINCT p.PAGE_TAG', 'PAGE_TAG')
            .innerJoin(IdtagFiles, 'f', 'f.FILES = p.FILES_ID')
            .where('f.SCHDNUMBER = :schdNumber', { schdNumber })
            .andWhere('f.SCHDCHAR = :schdChar', { schdChar })
            .andWhere('f.SCHDP = :schdp', { schdp })
            .andWhere('f.FILE_STATUS IN (:...statuses)', { statuses: [2, 3] });

        if (excludeFilesId != null) {
            qb.andWhere('f.FILES != :excludeFilesId', { excludeFilesId });
        }

        const rows = await qb.getRawMany<{ PAGE_TAG: string }>();
        const tagSet = new Set<string>();
        for (const row of rows) {
            if (row?.PAGE_TAG) {
                tagSet.add(String(row.PAGE_TAG).trim());
            }
        }
        return tagSet;
    }

    async findAllPagess(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(IdtagPages, 'pages');
        this.applyFilters(qb, 'pages', dto, ['FILES_ID']);
        return qb.getMany();
    }

    async findAllImage(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(IdtagImages, 'img');
        this.applyFilters(qb, 'img', dto, ['FILES_ID', 'PAGE_IMG']);
        return qb.getMany();
    }

    async findAllCn(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(IdtagCnData, 'cn');
        this.applyFilters(qb, 'cn', dto, ['FILES_ID', 'PAGE_CN']);
        return qb.getMany();
    }

    async findAllNc(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(IdtagNcDetail, 'N');
        this.applyFilters(qb, 'N', dto, ['TASKNAME', 'PAGE_NC']);
        qb.orderBy('N.FILES_ID', 'ASC').addOrderBy('SEQNO', 'ASC').addOrderBy('N.PAGE_NUM', 'ASC');
        return qb.getMany();
    }

    async findAllLabel(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(IdtagLabel, 'label');
        this.applyFilters(qb, 'label', dto, ['FILES_ID']);
        qb.orderBy('label.FILES_ID', 'ASC').addOrderBy('label.PAGE_NUM', 'ASC');
        return qb.getMany();
    }

    async createPrintedFile(
        fileData: CreateIdtagFilesDto,
        pagesData: Omit<CreateIdtagPagesDto, 'FILES_ID'>[],
        orderData: Omit<IdtagOrders, 'FILE_ID'>[] = [],
    ) {
        return this.manager.transaction(async (em) => {
            const savedFile = await em.save(IdtagFiles, fileData);
            const pageEntities = pagesData.map((pageData) =>
                em.create(IdtagPages, {
                    ...pageData,
                    FILES_ID: savedFile.FILES,
                    PAGE_NUM: Number(pageData.PAGE_NUM),
                    PAGE_STATUS: pageData.PAGE_STATUS ?? '0',
                    PAGE_ITEM: pageData.PAGE_ITEM,
                    PAGE_ITEMPACKING: pageData.PAGE_ITEMPACKING,
                    PAGE_PROCESS: pageData.PAGE_PROCESS,
                    PAGE_DRAWING: pageData.PAGE_DRAWING,
                }),
            );

            const INSERT_CHUNK = 500;
            for (let i = 0; i < pageEntities.length; i += INSERT_CHUNK) {
                await em.insert(IdtagPages, pageEntities.slice(i, i + INSERT_CHUNK));
            }

            const orderEntities = orderData.map((row) =>
                em.create(IdtagOrders, {
                    ...row,
                    FILE_ID: savedFile.FILES,
                    FILE_PAGE: Number(row.FILE_PAGE),
                    FILE_ORDER_QTY: Number(row.FILE_ORDER_QTY),
                }),
            );

            for (let i = 0; i < orderEntities.length; i += INSERT_CHUNK) {
                await em.insert(IdtagOrders, orderEntities.slice(i, i + INSERT_CHUNK));
            }

            return savedFile;
        });
    }

    async createFiles(fileData: CreateIdtagFilesDto) {
        return await this.manager.save(IdtagFiles, fileData);
    }

    async createIdtagsOrder(orderData: Partial<IdtagOrders>) {
        return await this.manager.save(IdtagOrders, orderData);
    }

    async updateFiles(fileData: UpdateIdtagFilesDto) {
        return await this.manager.update(IdtagFiles, { FILES: fileData.FILES }, fileData);
    }

    async markStuckPendingFilesAsError(): Promise<number> {
        const result = await this.manager
            .createQueryBuilder()
            .update(IdtagFiles)
            .set({
                FILE_STATUS: 4,
                PRINTED_DATE: null,
                FILE_PRINTEDPAGE: 0,
            })
            .where('FILE_STATUS = :status', { status: 0 })
            .execute();
        return result.affected ?? 0;
    }

    async updatePages(
        pagesData: Array<
            Omit<UpadateIdtagPagesDto, 'FILES_ID' | 'PAGE_NUM'> &
                Pick<CreateIdtagPagesDto, 'FILES_ID' | 'PAGE_NUM'> & {
                    NEXT_FILES_ID?: number;
                }
        >,
    ) {
        const updatePromises = pagesData.map((pageData) => {
            const { FILES_ID, PAGE_NUM, NEXT_FILES_ID, ...updateData } = pageData;
            return this.manager.update(
                IdtagPages,
                { FILES_ID, PAGE_NUM },
                {
                    ...updateData,
                    ...(NEXT_FILES_ID != null ? { FILES_ID: NEXT_FILES_ID } : {}),
                },
            );
        });
        await Promise.all(updatePromises);
        return { updated: updatePromises.length };
    }

    async bulkUpdatePagesByPageNums(
        filesId: number,
        pageNums: number[],
        patch: Partial<IdtagPages>,
    ) {
        if (!pageNums.length) {
            return { updated: 0 };
        }
        const uniqueNums = Array.from(new Set(pageNums));
        const CHUNK_SIZE = 500;
        for (let i = 0; i < uniqueNums.length; i += CHUNK_SIZE) {
            const chunk = uniqueNums.slice(i, i + CHUNK_SIZE);
            await this.manager
                .createQueryBuilder()
                .update(IdtagPages)
                .set(patch)
                .where('FILES_ID = :filesId', { filesId })
                .andWhere('PAGE_NUM IN (:...chunk)', { chunk })
                .execute();
        }
        return { updated: uniqueNums.length };
    }

    async bulkUpdateAllPages(filesId: number, patch: Partial<IdtagPages>, maxPageNum?: number) {
        const qb = this.manager
            .createQueryBuilder()
            .update(IdtagPages)
            .set(patch)
            .where('FILES_ID = :filesId', { filesId });
        if (maxPageNum != null) {
            qb.andWhere('PAGE_NUM <= :maxPageNum', { maxPageNum });
        }
        return qb.execute();
    }

    async deleteFiles(filesId: number) {
        return this.manager.transaction(async (em) => {
            const file = await em.delete(IdtagFiles, { FILES: filesId });
            const pages = await em.delete(IdtagPages, { FILES_ID: filesId });
            const orders = await em.delete(IdtagOrders, { FILE_ID: filesId });
            return { file, pages, orders };
        });
    }

    async deletePages(pagesId: number) {
        return this.manager.delete(IdtagPages, { PAGE_ID: pagesId });
    }

    async Special(filesId: number) {
        return await this.manager.query(
            `
            select * from M008KP M
            left join F001KP F ON M.M8K03 = F01R07
            left join IDTAGS_PAGES P ON F.F01R01 = P.PAGE_TAG
            left join IDTAGS_FILES S ON S.FILES = P.FILES_ID
            where m8k01 = '2026104' AND M8K02 = 'P1' AND FILES_ID = :filesId`,
            [filesId],
        );
    }

    async getPr() {
        return await this.manager.query(`SELECT * FROM PR202610B@DATACENTER`);
    }

    // async updatePageImage(filesId: number, pageNum: number, pageImg: string) {
    //     return this.getRepository(IdtagPages).update(
    //         {
    //             FILES_ID: filesId,
    //             PAGE_NUM: pageNum,
    //         },
    //         {
    //             PAGE_IMG: '1',
    //         },
    //     );
    // }

    // async updatePrintFileStatus(files: number, status: number, page?: number) {
    //     return this.getRepository(IdtagFiles).update(
    //         {
    //             FILES: files,
    //         },
    //         {
    //             FILE_STATUS: status,
    //             PRINTED_DATE: status == 3 ? new Date() : null,
    //             FILE_PRINTEDPAGE: page || 0,
    //         },
    //     );
    // }

    // async updatePrintPagesStatus(files: number, status: number) {
    //     return this.manager
    //         .createQueryBuilder()
    //         .update(IdtagPages)
    //         .set({ PAGE_STATUS: status })
    //         .where('FILES_ID = :files', { files })
    //         .execute();
    // }

    // async updateNcPagesStatus(files: number, status: string) {
    //     return this.manager
    //         .createQueryBuilder()
    //         .update(IdtagPages)
    //         .set({ PAGE_NC: status })
    //         .where('FILES_ID = :files', { files })
    //         .execute();
    // }

    // async updateNcPagesStatusByPageNums(
    //     files: number,
    //     pageNums: number[],
    //     status: string,
    // ) {
    //     if (!pageNums.length) return;

    //     return this.manager
    //         .createQueryBuilder()
    //         .update(IdtagPages)
    //         .set({ PAGE_NC: status })
    //         .where('FILES_ID = :files', { files })
    //         .andWhere('PAGE_NUM IN (:...pageNums)', { pageNums })
    //         .execute();
    // }

    // async findAllFiles(dto: SearchIdtagFilesDto) {
    //     const qb = this.manager.createQueryBuilder(IdtagFiles, 'files');
    //     await applyDynamicFilters(qb, dto, 'files');
    //     return qb.getMany();
    // }

    // async deletePdf(filesId: number) {
    //     const file = this.manager.delete(IdtagFiles, { FILES: filesId });
    //     const pages = await this.manager.delete(IdtagPages, {
    //         FILES_ID: filesId,
    //     });
    //     return { file, pages };
    // }

    // NC Detail
}
