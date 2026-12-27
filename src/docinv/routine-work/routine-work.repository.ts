import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ROUTINE_TASK } from 'src/common/Entities/docinv/table/ROUTINE_TASK.entity';
import { ROUTINE_LOG } from 'src/common/Entities/docinv/table/ROUTINE_LOG.entity';
import {
    QueryRoutineLogsDto,
    SearchRoutineTaskDto,
} from './dto/routine-work.dto';

@Injectable()
export class RoutineWorkRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    // ------------------------------------------------------------------------
    // ROUTINE_TASK
    // ------------------------------------------------------------------------

    async findTasks(q: SearchRoutineTaskDto = {}) {
        const qb = this.getRepository(ROUTINE_TASK)
            .createQueryBuilder('t')
            .orderBy('t.IS_ACTIVE', 'DESC')
            .addOrderBy('t.SEC_CODE', 'ASC')
            .addOrderBy('t.ROUTINE_CODE', 'ASC')
            .addOrderBy('t.ROUTINE_ID', 'ASC');

        if (q.IS_ACTIVE != null) {
            qb.andWhere('t.IS_ACTIVE = :isActive', {
                isActive: Number(q.IS_ACTIVE) ? 1 : 0,
            });
        }
        if (q.SEC_CODE?.trim()) {
            qb.andWhere('UPPER(TRIM(t.SEC_CODE)) = :sec', {
                sec: q.SEC_CODE.trim().toUpperCase(),
            });
        }
        if (q.CATEGORY?.trim()) {
            qb.andWhere('UPPER(TRIM(t.CATEGORY)) = :cat', {
                cat: q.CATEGORY.trim().toUpperCase(),
            });
        }
        if (q.FREQUENCY?.trim()) {
            qb.andWhere('UPPER(TRIM(t.FREQUENCY)) = :freq', {
                freq: q.FREQUENCY.trim().toUpperCase(),
            });
        }
        if (q.EMPNO?.trim()) {
            const emp = q.EMPNO.trim();
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('TRIM(t.PRIMARY_EMPNO) = :emp', { emp }).orWhere(
                        'TRIM(t.BACKUP_EMPNO) = :emp',
                        { emp },
                    );
                }),
            );
        }
        if (q.SEARCH?.trim()) {
            const kw = `%${q.SEARCH.trim().toUpperCase()}%`;
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('UPPER(t.TITLE) LIKE :kw', { kw })
                        .orWhere('UPPER(t.ROUTINE_CODE) LIKE :kw', { kw })
                        .orWhere('UPPER(t.PRIMARY_NAME) LIKE :kw', { kw })
                        .orWhere('UPPER(t.BACKUP_NAME) LIKE :kw', { kw })
                        .orWhere('UPPER(t.DESCRIPTION) LIKE :kw', { kw });
                }),
            );
        }

        return qb.getMany();
    }

    async findTaskById(routineId: number) {
        return this.getRepository(ROUTINE_TASK).findOne({
            where: { ROUTINE_ID: routineId },
        });
    }

    async findTaskByCode(code: string, excludeId?: number) {
        const qb = this.getRepository(ROUTINE_TASK)
            .createQueryBuilder('t')
            .where('UPPER(TRIM(t.ROUTINE_CODE)) = :code', {
                code: code.trim().toUpperCase(),
            });
        if (excludeId != null) {
            qb.andWhere('t.ROUTINE_ID <> :excludeId', { excludeId });
        }
        return qb.getOne();
    }

    async countAllTasks(): Promise<number> {
        return this.getRepository(ROUTINE_TASK).count();
    }

    async saveTask(data: Partial<ROUTINE_TASK>) {
        const repo = this.getRepository(ROUTINE_TASK);
        return repo.save(repo.create(data));
    }

    async deleteTask(routineId: number) {
        await this.getRepository(ROUTINE_LOG).delete({ ROUTINE_ID: routineId });
        return this.getRepository(ROUTINE_TASK).delete({
            ROUTINE_ID: routineId,
        });
    }

    // ------------------------------------------------------------------------
    // ROUTINE_LOG
    // ------------------------------------------------------------------------

    async findLogsByDateRange(
        startDate: Date,
        endExclusive: Date,
        q: Partial<QueryRoutineLogsDto> = {},
    ) {
        const qb = this.getRepository(ROUTINE_LOG)
            .createQueryBuilder('l')
            .leftJoinAndSelect('l.task', 't')
            .where('l.WORK_DATE >= :startDate', { startDate })
            .andWhere('l.WORK_DATE < :endExclusive', { endExclusive })
            .orderBy('l.WORK_DATE', 'DESC')
            .addOrderBy('l.LOG_ID', 'DESC');

        if (q.EMPNO?.trim()) {
            qb.andWhere('TRIM(l.EMPNO) = :empno', { empno: q.EMPNO.trim() });
        }
        if (q.SEC_CODE?.trim()) {
            qb.andWhere('UPPER(TRIM(l.SEC_CODE)) = :sec', {
                sec: q.SEC_CODE.trim().toUpperCase(),
            });
        }
        if (q.ROUTINE_ID != null) {
            qb.andWhere('l.ROUTINE_ID = :routineId', {
                routineId: Number(q.ROUTINE_ID),
            });
        }
        if (q.STATUS?.trim()) {
            qb.andWhere('l.STATUS = :status', { status: q.STATUS.trim() });
        }

        return qb.getMany();
    }

    async findLogByTaskAndDay(
        routineId: number,
        dayStart: Date,
        dayEndExclusive: Date,
    ) {
        return this.getRepository(ROUTINE_LOG)
            .createQueryBuilder('l')
            .where('l.ROUTINE_ID = :routineId', { routineId })
            .andWhere('l.WORK_DATE >= :dayStart', { dayStart })
            .andWhere('l.WORK_DATE < :dayEndExclusive', { dayEndExclusive })
            .getOne();
    }

    async findLogById(logId: number) {
        return this.getRepository(ROUTINE_LOG).findOne({
            where: { LOG_ID: logId },
        });
    }

    async saveLog(data: Partial<ROUTINE_LOG>) {
        const repo = this.getRepository(ROUTINE_LOG);
        return repo.save(repo.create(data));
    }

    async deleteLog(logId: number) {
        return this.getRepository(ROUTINE_LOG).delete({ LOG_ID: logId });
    }
}
