import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    ROUTINE_TASK,
    RoutineFrequency,
} from 'src/common/Entities/docinv/table/ROUTINE_TASK.entity';
import {
    ROUTINE_LOG,
    RoutineLogStatus,
} from 'src/common/Entities/docinv/table/ROUTINE_LOG.entity';
import {
    BulkCheckInRoutineDto,
    CheckInRoutineDto,
    CreateRoutineTaskDto,
    QueryDailyRoutineDto,
    QueryRoutineLogsDto,
    SearchRoutineTaskDto,
    UpdateRoutineTaskDto,
} from './dto/routine-work.dto';
import { RoutineWorkRepository } from './routine-work.repository';

function round2(val: number): number {
    return Math.round((Number(val) || 0) * 100) / 100;
}

export function parseDateOnly(val?: string | Date | null): Date | null {
    if (val == null || val === '') return null;
    if (val instanceof Date) {
        if (Number.isNaN(val.getTime())) return null;
        return new Date(val.getFullYear(), val.getMonth(), val.getDate());
    }
    const raw = String(val).trim();
    const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
    if (ymd) {
        return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
        throw new BadRequestException(`Invalid date value: ${val}`);
    }
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function formatYmd(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function addDays(d: Date, days: number): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

export function normalizeScheduleDays(
    frequency: RoutineFrequency,
    raw?: string | null,
): string {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) {
        if (frequency === 'DAILY') return '1,2,3,4,5';
        if (frequency === 'WEEKLY') return '1';
        return '1';
    }
    const maxVal = frequency === 'MONTHLY' ? 31 : 7;
    const nums = Array.from(
        new Set(
            trimmed
                .split(',')
                .map((s) => Number(s.trim()))
                .filter((n) => Number.isInteger(n) && n >= 1 && n <= maxVal),
        ),
    ).sort((a, b) => a - b);

    if (!nums.length) {
        return normalizeScheduleDays(frequency, '');
    }
    return nums.join(',');
}

/**
 * Determine whether a routine task is scheduled to run on a specific calendar date.
 * ISO weekday convention: Monday = 1 .. Sunday = 7.
 */
export function isTaskDueOnDate(
    task: Pick<
        ROUTINE_TASK,
        'FREQUENCY' | 'SCHEDULE_DAYS' | 'EFFECTIVE_FROM' | 'EFFECTIVE_TO' | 'IS_ACTIVE'
    >,
    workDate: Date,
): boolean {
    if (Number(task.IS_ACTIVE) === 0) return false;

    const target = new Date(
        workDate.getFullYear(),
        workDate.getMonth(),
        workDate.getDate(),
    );

    if (task.EFFECTIVE_FROM) {
        const effFrom = parseDateOnly(task.EFFECTIVE_FROM);
        if (effFrom && target.getTime() < effFrom.getTime()) return false;
    }
    if (task.EFFECTIVE_TO) {
        const effTo = parseDateOnly(task.EFFECTIVE_TO);
        if (effTo && target.getTime() > effTo.getTime()) return false;
    }

    const freq = (task.FREQUENCY || 'DAILY') as RoutineFrequency;
    const days = normalizeScheduleDays(freq, task.SCHEDULE_DAYS)
        .split(',')
        .map(Number);

    if (freq === 'MONTHLY') {
        const dom = target.getDate();
        const lastDayOfMonth = new Date(
            target.getFullYear(),
            target.getMonth() + 1,
            0,
        ).getDate();
        return days.some((d) => d === dom || (d > lastDayOfMonth && dom === lastDayOfMonth));
    }

    // DAILY or WEEKLY: 1 = Mon .. 7 = Sun
    const jsDay = target.getDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    return days.includes(isoDay);
}

@Injectable()
export class RoutineWorkService {
    constructor(private readonly repo: RoutineWorkRepository) {}

    // ------------------------------------------------------------------------
    // ROUTINE TASK MASTER
    // ------------------------------------------------------------------------

    async listTasks(query: SearchRoutineTaskDto = {}) {
        return this.repo.findTasks(query);
    }

    async getTask(routineId: number) {
        const task = await this.repo.findTaskById(routineId);
        if (!task) {
            throw new NotFoundException(`Routine task #${routineId} not found`);
        }
        return task;
    }

    async createTask(dto: CreateRoutineTaskDto) {
        const frequency: RoutineFrequency = dto.FREQUENCY || 'DAILY';
        const code = dto.ROUTINE_CODE?.trim()
            ? dto.ROUTINE_CODE.trim().toUpperCase()
            : await this.generateNextCode();

        const duplicate = await this.repo.findTaskByCode(code);
        if (duplicate) {
            throw new ConflictException(`Routine code "${code}" already exists`);
        }

        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        return this.repo.saveTask({
            ROUTINE_CODE: code,
            TITLE: dto.TITLE.trim(),
            DESCRIPTION: dto.DESCRIPTION?.trim() || null,
            CATEGORY: dto.CATEGORY?.trim().toUpperCase() || 'DAILY_OPS',
            SEC_CODE: dto.SEC_CODE?.trim().toUpperCase() || null,
            FREQUENCY: frequency,
            SCHEDULE_DAYS: normalizeScheduleDays(frequency, dto.SCHEDULE_DAYS),
            STD_HOURS: round2(dto.STD_HOURS ?? 0.5),
            PRIMARY_EMPNO: dto.PRIMARY_EMPNO?.trim() || null,
            PRIMARY_NAME: dto.PRIMARY_NAME?.trim() || null,
            BACKUP_EMPNO: dto.BACKUP_EMPNO?.trim() || null,
            BACKUP_NAME: dto.BACKUP_NAME?.trim() || null,
            EFFECTIVE_FROM: parseDateOnly(dto.EFFECTIVE_FROM),
            EFFECTIVE_TO: parseDateOnly(dto.EFFECTIVE_TO),
            IS_ACTIVE: dto.IS_ACTIVE == null ? 1 : Number(dto.IS_ACTIVE) ? 1 : 0,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        });
    }

    async updateTask(routineId: number, dto: UpdateRoutineTaskDto) {
        const existing = await this.repo.findTaskById(routineId);
        if (!existing) {
            throw new NotFoundException(`Routine task #${routineId} not found`);
        }

        const nextCode = dto.ROUTINE_CODE?.trim()
            ? dto.ROUTINE_CODE.trim().toUpperCase()
            : existing.ROUTINE_CODE;

        if (nextCode !== existing.ROUTINE_CODE) {
            const duplicate = await this.repo.findTaskByCode(nextCode, routineId);
            if (duplicate) {
                throw new ConflictException(`Routine code "${nextCode}" already exists`);
            }
        }

        const nextFreq = (dto.FREQUENCY || existing.FREQUENCY || 'DAILY') as RoutineFrequency;
        const nextSchedule =
            dto.SCHEDULE_DAYS !== undefined || dto.FREQUENCY !== undefined
                ? normalizeScheduleDays(
                      nextFreq,
                      dto.SCHEDULE_DAYS !== undefined
                          ? dto.SCHEDULE_DAYS
                          : existing.SCHEDULE_DAYS,
                  )
                : existing.SCHEDULE_DAYS;

        return this.repo.saveTask({
            ...existing,
            ROUTINE_CODE: nextCode,
            TITLE: dto.TITLE !== undefined ? dto.TITLE.trim() : existing.TITLE,
            DESCRIPTION:
                dto.DESCRIPTION !== undefined
                    ? dto.DESCRIPTION?.trim() || null
                    : existing.DESCRIPTION,
            CATEGORY:
                dto.CATEGORY !== undefined
                    ? dto.CATEGORY?.trim().toUpperCase() || 'DAILY_OPS'
                    : existing.CATEGORY,
            SEC_CODE:
                dto.SEC_CODE !== undefined
                    ? dto.SEC_CODE?.trim().toUpperCase() || null
                    : existing.SEC_CODE,
            FREQUENCY: nextFreq,
            SCHEDULE_DAYS: nextSchedule,
            STD_HOURS:
                dto.STD_HOURS !== undefined
                    ? round2(dto.STD_HOURS)
                    : Number(existing.STD_HOURS) || 0,
            PRIMARY_EMPNO:
                dto.PRIMARY_EMPNO !== undefined
                    ? dto.PRIMARY_EMPNO?.trim() || null
                    : existing.PRIMARY_EMPNO,
            PRIMARY_NAME:
                dto.PRIMARY_NAME !== undefined
                    ? dto.PRIMARY_NAME?.trim() || null
                    : existing.PRIMARY_NAME,
            BACKUP_EMPNO:
                dto.BACKUP_EMPNO !== undefined
                    ? dto.BACKUP_EMPNO?.trim() || null
                    : existing.BACKUP_EMPNO,
            BACKUP_NAME:
                dto.BACKUP_NAME !== undefined
                    ? dto.BACKUP_NAME?.trim() || null
                    : existing.BACKUP_NAME,
            EFFECTIVE_FROM:
                dto.EFFECTIVE_FROM !== undefined
                    ? parseDateOnly(dto.EFFECTIVE_FROM)
                    : existing.EFFECTIVE_FROM,
            EFFECTIVE_TO:
                dto.EFFECTIVE_TO !== undefined
                    ? parseDateOnly(dto.EFFECTIVE_TO)
                    : existing.EFFECTIVE_TO,
            IS_ACTIVE:
                dto.IS_ACTIVE !== undefined
                    ? Number(dto.IS_ACTIVE)
                        ? 1
                        : 0
                    : existing.IS_ACTIVE,
            UPDATED_BY: dto.UPDATED_BY?.trim() || existing.UPDATED_BY || 'SYSTEM',
        });
    }

    async deleteTask(routineId: number) {
        const existing = await this.repo.findTaskById(routineId);
        if (!existing) {
            throw new NotFoundException(`Routine task #${routineId} not found`);
        }
        await this.repo.deleteTask(routineId);
        return { deleted: true, ROUTINE_ID: routineId };
    }

    // ------------------------------------------------------------------------
    // DAILY CHECK-IN SHEET
    // ------------------------------------------------------------------------

    async getDailySheet(query: QueryDailyRoutineDto = {}) {
        const workDate = parseDateOnly(query.WORK_DATE) || parseDateOnly(new Date());
        const nextDay = addDays(workDate, 1);

        const [tasks, logs] = await Promise.all([
            this.repo.findTasks({
                IS_ACTIVE: 1,
                SEC_CODE: query.SEC_CODE,
                CATEGORY: query.CATEGORY,
                EMPNO: query.EMPNO,
            }),
            this.repo.findLogsByDateRange(workDate, nextDay),
        ]);

        const logByRoutineId = new Map<number, ROUTINE_LOG>();
        for (const log of logs) {
            logByRoutineId.set(Number(log.ROUTINE_ID), log);
        }

        const items = tasks
            .map((task) => {
                const isDue = isTaskDueOnDate(task, workDate);
                const log = logByRoutineId.get(Number(task.ROUTINE_ID)) || null;
                return {
                    ...task,
                    STD_HOURS: round2(Number(task.STD_HOURS) || 0),
                    isDue,
                    log: log
                        ? {
                              ...log,
                              ACTUAL_HOURS: round2(Number(log.ACTUAL_HOURS) || 0),
                          }
                        : null,
                };
            })
            .filter((item) => query.INCLUDE_ALL || item.isDue || Boolean(item.log));

        let doneCount = 0;
        let issueCount = 0;
        let skippedCount = 0;
        let pendingCount = 0;
        let planHours = 0;
        let actualHours = 0;

        for (const item of items) {
            if (item.isDue) planHours += item.STD_HOURS;
            if (!item.log) {
                pendingCount += 1;
            } else {
                actualHours += item.log.ACTUAL_HOURS;
                if (item.log.STATUS === 'DONE') doneCount += 1;
                else if (item.log.STATUS === 'ISSUE') issueCount += 1;
                else if (item.log.STATUS === 'SKIPPED') skippedCount += 1;
            }
        }

        const completedTotal = doneCount + issueCount;
        const actionableTotal = items.length - skippedCount;

        return {
            workDate: formatYmd(workDate),
            summary: {
                totalDue: items.length,
                doneCount,
                issueCount,
                skippedCount,
                pendingCount,
                planHours: round2(planHours),
                actualHours: round2(actualHours),
                completionPct:
                    actionableTotal > 0
                        ? Math.round((completedTotal / actionableTotal) * 100)
                        : 0,
            },
            items,
        };
    }

    // ------------------------------------------------------------------------
    // CHECK-IN LOGS (1-CLICK UPSERT & BULK DONE ALL)
    // ------------------------------------------------------------------------

    async checkIn(dto: CheckInRoutineDto) {
        const task = await this.repo.findTaskById(dto.ROUTINE_ID);
        if (!task) {
            throw new NotFoundException(`Routine task #${dto.ROUTINE_ID} not found`);
        }

        const workDate = parseDateOnly(dto.WORK_DATE) || parseDateOnly(new Date());
        const nextDay = addDays(workDate, 1);
        const status: RoutineLogStatus = dto.STATUS || 'DONE';

        const resolvedHours =
            dto.ACTUAL_HOURS != null
                ? round2(dto.ACTUAL_HOURS)
                : status === 'SKIPPED'
                  ? 0
                  : round2(Number(task.STD_HOURS) || 0);

        const existing = await this.repo.findLogByTaskAndDay(
            dto.ROUTINE_ID,
            workDate,
            nextDay,
        );
        const actor = dto.UPDATED_BY?.trim() || dto.EMPNO.trim();

        if (existing) {
            return this.repo.saveLog({
                ...existing,
                EMPNO: dto.EMPNO.trim(),
                EMP_NAME: dto.EMP_NAME?.trim() || existing.EMP_NAME || null,
                SEC_CODE:
                    dto.SEC_CODE?.trim().toUpperCase() ||
                    existing.SEC_CODE ||
                    task.SEC_CODE ||
                    null,
                STATUS: status,
                ACTUAL_HOURS: resolvedHours,
                REMARK: dto.REMARK !== undefined ? dto.REMARK?.trim() || null : existing.REMARK,
                UPDATED_BY: actor,
            });
        }

        return this.repo.saveLog({
            ROUTINE_ID: dto.ROUTINE_ID,
            WORK_DATE: workDate,
            EMPNO: dto.EMPNO.trim(),
            EMP_NAME: dto.EMP_NAME?.trim() || null,
            SEC_CODE: dto.SEC_CODE?.trim().toUpperCase() || task.SEC_CODE || null,
            STATUS: status,
            ACTUAL_HOURS: resolvedHours,
            REMARK: dto.REMARK?.trim() || null,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        });
    }

    async bulkCheckIn(dto: BulkCheckInRoutineDto) {
        const results: ROUTINE_LOG[] = [];
        for (const item of dto.items) {
            const saved = await this.checkIn({
                ROUTINE_ID: item.ROUTINE_ID,
                WORK_DATE: dto.WORK_DATE,
                EMPNO: dto.EMPNO,
                EMP_NAME: dto.EMP_NAME,
                SEC_CODE: dto.SEC_CODE,
                STATUS: item.STATUS || 'DONE',
                ACTUAL_HOURS: item.ACTUAL_HOURS,
                REMARK: item.REMARK,
                UPDATED_BY: dto.UPDATED_BY,
            });
            results.push(saved);
        }
        return {
            count: results.length,
            logs: results,
        };
    }

    async listLogs(query: QueryRoutineLogsDto = {}) {
        let startDate: Date;
        let endExclusive: Date;

        if (query.FISCAL_YEAR != null) {
            const fy = Number(query.FISCAL_YEAR);
            startDate = new Date(fy, 3, 1); // Apr 1
            endExclusive = new Date(fy + 1, 3, 1); // Next Apr 1
        } else {
            const today = parseDateOnly(new Date());
            const from = parseDateOnly(query.FROM_DATE) || addDays(today, -30);
            const to = parseDateOnly(query.TO_DATE) || today;
            startDate = from;
            endExclusive = addDays(to, 1);
        }

        return this.repo.findLogsByDateRange(startDate, endExclusive, query);
    }

    async deleteLog(logId: number) {
        const existing = await this.repo.findLogById(logId);
        if (!existing) {
            throw new NotFoundException(`Routine log #${logId} not found`);
        }
        await this.repo.deleteLog(logId);
        return { deleted: true, LOG_ID: logId };
    }

    // ------------------------------------------------------------------------
    // HELPERS
    // ------------------------------------------------------------------------

    private async generateNextCode(): Promise<string> {
        let seq = (await this.repo.countAllTasks()) + 1;
        for (let i = 0; i < 50; i++) {
            const candidate = `RT-${String(seq + i).padStart(3, '0')}`;
            const exists = await this.repo.findTaskByCode(candidate);
            if (!exists) return candidate;
        }
        return `RT-${Date.now()}`;
    }
}
