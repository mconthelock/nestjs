import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { SPECIAL_PROJECT } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT.entity';
import { SPECIAL_PROJECT_TASK } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK.entity';
import { SPECIAL_PROJECT_LOG } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_LOG.entity';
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
            .leftJoinAndSelect('p.logs', 'l')
            .orderBy('p.FISCAL_YEAR', 'DESC')
            .addOrderBy('p.PROJECT_ID', 'DESC')
            .addOrderBy('t.TASK_SEQ', 'ASC')
            .addOrderBy('t.TASK_ID', 'ASC')
            .addOrderBy('l.WORK_DATE', 'DESC')
            .addOrderBy('l.LOG_ID', 'DESC');

        if (q.FISCAL_YEAR != null) {
            qb.andWhere('p.FISCAL_YEAR = :fy', { fy: Number(q.FISCAL_YEAR) });
        }
        if (q.SEC_CODE?.trim()) {
            const sec = q.SEC_CODE.trim().toUpperCase();
            qb.andWhere(
                '(UPPER(TRIM(p.SEC_CODE)) = :sec OR EXISTS (SELECT 1 FROM DOCINV.SPECIAL_PROJECT_TASK st WHERE st.PROJECT_ID = p.PROJECT_ID AND UPPER(TRIM(st.SEC_CODE)) = :sec))',
                { sec },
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
            qb.andWhere(
                '(TRIM(p.OWNER_EMPNO) = :pic OR EXISTS (SELECT 1 FROM DOCINV.SPECIAL_PROJECT_TASK st WHERE st.PROJECT_ID = p.PROJECT_ID AND TRIM(st.PIC_EMPNO) = :pic))',
                { pic },
            );
        }
        if (q.SEARCH?.trim()) {
            const kw = `%${q.SEARCH.trim().toUpperCase()}%`;
            qb.andWhere(
                '(UPPER(p.PROJECT_NAME) LIKE :kw OR UPPER(p.PROJECT_CODE) LIKE :kw OR UPPER(COALESCE(p.OWNER_NAME, \'\')) LIKE :kw OR UPPER(COALESCE(p.DESCRIPTION, \'\')) LIKE :kw)',
                { kw },
            );
        }

        return qb.getMany();
    }

    async findProjectById(projectId: number) {
        return this.getRepository(SPECIAL_PROJECT)
            .createQueryBuilder('p')
            .leftJoinAndSelect('p.tasks', 't')
            .leftJoinAndSelect('p.logs', 'l')
            .where('p.PROJECT_ID = :projectId', { projectId })
            .orderBy('t.TASK_SEQ', 'ASC')
            .addOrderBy('t.TASK_ID', 'ASC')
            .addOrderBy('l.WORK_DATE', 'DESC')
            .addOrderBy('l.LOG_ID', 'DESC')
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
        await this.getRepository(SPECIAL_PROJECT_TASK).delete({
            PROJECT_ID: projectId,
        });
        return this.getRepository(SPECIAL_PROJECT).delete({
            PROJECT_ID: projectId,
        });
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
            .set({ TASK_ID: null })
            .where('TASK_ID = :taskId', { taskId })
            .execute();
        return this.getRepository(SPECIAL_PROJECT_TASK).delete({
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
