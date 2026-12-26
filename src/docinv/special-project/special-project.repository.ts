import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { SPECIAL_PROJECT } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT.entity';
import { SPECIAL_PROJECT_TASK } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK.entity';
import { SPECIAL_PROJECT_LOG } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_LOG.entity';
import { SPECIAL_PROJECT_PIC } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_PIC.entity';
import { SPECIAL_PROJECT_TASK_ITEM } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK_ITEM.entity';
import { SearchSpecialProjectDto } from './dto/special-project.dto';

@Injectable()
export class SpecialProjectRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    // ------------------------------------------------------------------------
    // SPECIAL_PROJECT
    // ------------------------------------------------------------------------

    async findProjects(q: SearchSpecialProjectDto = {}) {
        const qb = this.getRepository(SPECIAL_PROJECT)
            .createQueryBuilder('p')
            .leftJoinAndSelect('p.tasks', 't')
            .leftJoinAndSelect('t.items', 'ti')
            .leftJoinAndSelect('p.logs', 'l')
            .leftJoinAndSelect('p.pics', 'pic')
            .orderBy('p.FISCAL_YEAR', 'DESC')
            .addOrderBy('p.PROJECT_ID', 'DESC')
            .addOrderBy('t.TASK_SEQ', 'ASC')
            .addOrderBy('t.TASK_ID', 'ASC')
            .addOrderBy('ti.ITEM_SEQ', 'ASC')
            .addOrderBy('ti.ITEM_ID', 'ASC')
            .addOrderBy('l.WORK_DATE', 'DESC')
            .addOrderBy('l.LOG_ID', 'DESC')
            .addOrderBy('pic.PIC_ID', 'ASC');

        if (q.FISCAL_YEAR != null) {
            qb.andWhere('p.FISCAL_YEAR = :fy', { fy: Number(q.FISCAL_YEAR) });
        }
        if (q.SEC_CODE?.trim()) {
            const sec = q.SEC_CODE.trim().toUpperCase();
            const taskSecExists = qb
                .subQuery()
                .select('1')
                .from(SPECIAL_PROJECT_TASK, 'st_sec')
                .where('st_sec.PROJECT_ID = p.PROJECT_ID')
                .andWhere('UPPER(TRIM(st_sec.SEC_CODE)) = :sec')
                .getQuery();
            const picSecExists = qb
                .subQuery()
                .select('1')
                .from(SPECIAL_PROJECT_PIC, 'sp_sec')
                .where('sp_sec.PROJECT_ID = p.PROJECT_ID')
                .andWhere('UPPER(TRIM(sp_sec.SEC_CODE)) = :sec')
                .getQuery();
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('UPPER(TRIM(p.SEC_CODE)) = :sec', { sec })
                        .orWhere(`EXISTS ${taskSecExists}`, { sec })
                        .orWhere(`EXISTS ${picSecExists}`, { sec });
                }),
            );
        }
        if (q.STATUS?.trim()) {
            qb.andWhere('p.STATUS = :status', { status: q.STATUS.trim() });
        }
        if (q.CATEGORY?.trim()) {
            qb.andWhere('UPPER(TRIM(p.CATEGORY)) = :cat', {
                cat: q.CATEGORY.trim().toUpperCase(),
            });
        }
        if (q.OWNER_EMPNO?.trim()) {
            qb.andWhere('TRIM(p.OWNER_EMPNO) = :owner', {
                owner: q.OWNER_EMPNO.trim(),
            });
        }
        if (q.PIC_EMPNO?.trim()) {
            const pic = q.PIC_EMPNO.trim();
            const taskPicExists = qb
                .subQuery()
                .select('1')
                .from(SPECIAL_PROJECT_TASK, 'st_pic')
                .where('st_pic.PROJECT_ID = p.PROJECT_ID')
                .andWhere('TRIM(st_pic.PIC_EMPNO) = :pic')
                .getQuery();
            const projectPicExists = qb
                .subQuery()
                .select('1')
                .from(SPECIAL_PROJECT_PIC, 'sp_pic')
                .where('sp_pic.PROJECT_ID = p.PROJECT_ID')
                .andWhere('TRIM(sp_pic.EMPNO) = :pic')
                .getQuery();
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('TRIM(p.OWNER_EMPNO) = :pic', { pic })
                        .orWhere(`EXISTS ${taskPicExists}`, { pic })
                        .orWhere(`EXISTS ${projectPicExists}`, { pic });
                }),
            );
        }
        if (q.SEARCH?.trim()) {
            const kw = `%${q.SEARCH.trim().toUpperCase()}%`;
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('UPPER(p.PROJECT_NAME) LIKE :kw', { kw })
                        .orWhere('UPPER(p.PROJECT_CODE) LIKE :kw', { kw })
                        .orWhere('UPPER(p.OWNER_NAME) LIKE :kw', { kw })
                        .orWhere('UPPER(p.DESCRIPTION) LIKE :kw', { kw });
                }),
            );
        }

        return qb.getMany();
    }

    async findProjectById(projectId: number) {
        return this.getRepository(SPECIAL_PROJECT)
            .createQueryBuilder('p')
            .leftJoinAndSelect('p.tasks', 't')
            .leftJoinAndSelect('t.items', 'ti')
            .leftJoinAndSelect('p.logs', 'l')
            .leftJoinAndSelect('p.pics', 'pic')
            .where('p.PROJECT_ID = :projectId', { projectId })
            .orderBy('t.TASK_SEQ', 'ASC')
            .addOrderBy('t.TASK_ID', 'ASC')
            .addOrderBy('ti.ITEM_SEQ', 'ASC')
            .addOrderBy('ti.ITEM_ID', 'ASC')
            .addOrderBy('l.WORK_DATE', 'DESC')
            .addOrderBy('l.LOG_ID', 'DESC')
            .addOrderBy('pic.PIC_ID', 'ASC')
            .getOne();
    }

    async findProjectByCode(code: string, excludeId?: number) {
        const qb = this.getRepository(SPECIAL_PROJECT)
            .createQueryBuilder('p')
            .where('UPPER(TRIM(p.PROJECT_CODE)) = :code', {
                code: code.trim().toUpperCase(),
            });
        if (excludeId != null) {
            qb.andWhere('p.PROJECT_ID <> :excludeId', { excludeId });
        }
        return qb.getOne();
    }

    async countProjectsByYear(fiscalYear: number): Promise<number> {
        return this.getRepository(SPECIAL_PROJECT).count({
            where: { FISCAL_YEAR: fiscalYear },
        });
    }

    async saveProject(data: Partial<SPECIAL_PROJECT>) {
        const repo = this.getRepository(SPECIAL_PROJECT);
        return repo.save(repo.create(data));
    }

    async deleteProject(projectId: number) {
        await this.getRepository(SPECIAL_PROJECT_LOG).delete({
            PROJECT_ID: projectId,
        });
        await this.getRepository(SPECIAL_PROJECT_TASK_ITEM).delete({
            PROJECT_ID: projectId,
        });
        await this.getRepository(SPECIAL_PROJECT_TASK).delete({
            PROJECT_ID: projectId,
        });
        await this.getRepository(SPECIAL_PROJECT_PIC).delete({
            PROJECT_ID: projectId,
        });
        return this.getRepository(SPECIAL_PROJECT).delete({
            PROJECT_ID: projectId,
        });
    }

    // ------------------------------------------------------------------------
    // SPECIAL_PROJECT_PIC
    // ------------------------------------------------------------------------

    async replaceProjectPics(
        projectId: number,
        items: Partial<SPECIAL_PROJECT_PIC>[],
    ) {
        const repo = this.getRepository(SPECIAL_PROJECT_PIC);
        await repo.delete({ PROJECT_ID: projectId });
        if (!items.length) return [];
        return repo.save(items.map((item) => repo.create(item)));
    }

    // ------------------------------------------------------------------------
    // SPECIAL_PROJECT_TASK
    // ------------------------------------------------------------------------

    async findTasksByProject(projectId: number) {
        return this.getRepository(SPECIAL_PROJECT_TASK).find({
            where: { PROJECT_ID: projectId },
            order: { TASK_SEQ: 'ASC', TASK_ID: 'ASC' },
        });
    }

    async findTaskById(taskId: number) {
        return this.getRepository(SPECIAL_PROJECT_TASK).findOne({
            where: { TASK_ID: taskId },
        });
    }

    async getNextTaskSeq(projectId: number): Promise<number> {
        const row = await this.getRepository(SPECIAL_PROJECT_TASK)
            .createQueryBuilder('t')
            .select('MAX(t.TASK_SEQ)', 'MAX_SEQ')
            .where('t.PROJECT_ID = :projectId', { projectId })
            .getRawOne();
        return (Number(row?.MAX_SEQ) || 0) + 1;
    }

    async saveTask(data: Partial<SPECIAL_PROJECT_TASK>) {
        const repo = this.getRepository(SPECIAL_PROJECT_TASK);
        return repo.save(repo.create(data));
    }

    async saveTasks(items: Partial<SPECIAL_PROJECT_TASK>[]) {
        if (!items.length) return [];
        const repo = this.getRepository(SPECIAL_PROJECT_TASK);
        return repo.save(items.map((item) => repo.create(item)));
    }

    async deleteTask(taskId: number) {
        await this.getRepository(SPECIAL_PROJECT_LOG)
            .createQueryBuilder()
            .update(SPECIAL_PROJECT_LOG)
            .set({ TASK_ID: null, ITEM_ID: null })
            .where('TASK_ID = :taskId', { taskId })
            .execute();
        await this.getRepository(SPECIAL_PROJECT_TASK_ITEM).delete({
            TASK_ID: taskId,
        });
        return this.getRepository(SPECIAL_PROJECT_TASK).delete({
            TASK_ID: taskId,
        });
    }

    async deleteTasksByProject(projectId: number) {
        await this.getRepository(SPECIAL_PROJECT_LOG)
            .createQueryBuilder()
            .update(SPECIAL_PROJECT_LOG)
            .set({ TASK_ID: null, ITEM_ID: null })
            .where('PROJECT_ID = :projectId', { projectId })
            .execute();
        await this.getRepository(SPECIAL_PROJECT_TASK_ITEM).delete({
            PROJECT_ID: projectId,
        });
        return this.getRepository(SPECIAL_PROJECT_TASK).delete({
            PROJECT_ID: projectId,
        });
    }

    // ------------------------------------------------------------------------
    // SPECIAL_PROJECT_TASK_ITEM (PIC Sub-Plan Breakdown)
    // ------------------------------------------------------------------------

    async findTaskItemById(itemId: number) {
        return this.getRepository(SPECIAL_PROJECT_TASK_ITEM).findOne({
            where: { ITEM_ID: itemId },
        });
    }

    async findTaskItemsByTask(taskId: number) {
        return this.getRepository(SPECIAL_PROJECT_TASK_ITEM).find({
            where: { TASK_ID: taskId },
            order: { ITEM_SEQ: 'ASC', ITEM_ID: 'ASC' },
        });
    }

    async getNextTaskItemSeq(taskId: number): Promise<number> {
        const row = await this.getRepository(SPECIAL_PROJECT_TASK_ITEM)
            .createQueryBuilder('ti')
            .select('MAX(ti.ITEM_SEQ)', 'MAX_SEQ')
            .where('ti.TASK_ID = :taskId', { taskId })
            .getRawOne();
        return (Number(row?.MAX_SEQ) || 0) + 1;
    }

    async saveTaskItem(data: Partial<SPECIAL_PROJECT_TASK_ITEM>) {
        const repo = this.getRepository(SPECIAL_PROJECT_TASK_ITEM);
        return repo.save(repo.create(data));
    }

    async saveTaskItems(items: Partial<SPECIAL_PROJECT_TASK_ITEM>[]) {
        if (!items.length) return [];
        const repo = this.getRepository(SPECIAL_PROJECT_TASK_ITEM);
        return repo.save(items.map((item) => repo.create(item)));
    }

    async deleteTaskItem(itemId: number) {
        await this.getRepository(SPECIAL_PROJECT_LOG)
            .createQueryBuilder()
            .update(SPECIAL_PROJECT_LOG)
            .set({ ITEM_ID: null })
            .where('ITEM_ID = :itemId', { itemId })
            .execute();
        return this.getRepository(SPECIAL_PROJECT_TASK_ITEM).delete({
            ITEM_ID: itemId,
        });
    }

    async deleteTaskItemsByTask(taskId: number) {
        await this.getRepository(SPECIAL_PROJECT_LOG)
            .createQueryBuilder()
            .update(SPECIAL_PROJECT_LOG)
            .set({ ITEM_ID: null })
            .where('TASK_ID = :taskId', { taskId })
            .execute();
        return this.getRepository(SPECIAL_PROJECT_TASK_ITEM).delete({
            TASK_ID: taskId,
        });
    }

    // ------------------------------------------------------------------------
    // SPECIAL_PROJECT_LOG
    // ------------------------------------------------------------------------

    async findLogsByProject(projectId: number) {
        return this.getRepository(SPECIAL_PROJECT_LOG).find({
            where: { PROJECT_ID: projectId },
            order: { WORK_DATE: 'DESC', LOG_ID: 'DESC' },
        });
    }

    async findLogsByTask(taskId: number) {
        return this.getRepository(SPECIAL_PROJECT_LOG).find({
            where: { TASK_ID: taskId },
            order: { WORK_DATE: 'DESC', LOG_ID: 'DESC' },
        });
    }

    async findLogById(logId: number) {
        return this.getRepository(SPECIAL_PROJECT_LOG).findOne({
            where: { LOG_ID: logId },
        });
    }

    async saveLog(data: Partial<SPECIAL_PROJECT_LOG>) {
        const repo = this.getRepository(SPECIAL_PROJECT_LOG);
        return repo.save(repo.create(data));
    }

    async deleteLog(logId: number) {
        return this.getRepository(SPECIAL_PROJECT_LOG).delete({ LOG_ID: logId });
    }
}
