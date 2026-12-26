import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    SPECIAL_PROJECT,
    SpecialProjectStatus,
} from 'src/common/Entities/docinv/table/SPECIAL_PROJECT.entity';
import { SPECIAL_PROJECT_TASK } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK.entity';
import { SPECIAL_PROJECT_PIC } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_PIC.entity';
import { SPECIAL_PROJECT_TASK_ITEM } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK_ITEM.entity';
import {
    BulkCreateSpecialProjectTaskItemsDto,
    BulkCreateSpecialProjectTasksDto,
    CreateSpecialProjectDto,
    CreateSpecialProjectLogDto,
    CreateSpecialProjectTaskDto,
    CreateSpecialProjectTaskItemDto,
    SearchSpecialProjectDto,
    SpecialProjectPicInputDto,
    UpdateSpecialProjectDto,
    UpdateSpecialProjectLogDto,
    UpdateSpecialProjectTaskDto,
    UpdateSpecialProjectTaskItemDto,
} from './dto/special-project.dto';
import { SpecialProjectRepository } from './special-project.repository';

function round2(val: number): number {
    return Math.round((Number(val) || 0) * 100) / 100;
}

function clampPct(val: number): number {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, round2(n)));
}

function parseOptionalDate(val?: string | Date | null): Date | null {
    if (val == null || val === '') return null;
    if (val instanceof Date) {
        return Number.isNaN(val.getTime()) ? null : val;
    }
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) {
        throw new BadRequestException(`Invalid date value: ${val}`);
    }
    return d;
}

function minDate(dates: Array<Date | string | null | undefined>): Date | null {
    let best: Date | null = null;
    for (const raw of dates) {
        if (!raw) continue;
        const d = raw instanceof Date ? raw : new Date(raw);
        if (Number.isNaN(d.getTime())) continue;
        if (!best || d.getTime() < best.getTime()) best = d;
    }
    return best;
}

function maxDate(dates: Array<Date | string | null | undefined>): Date | null {
    let best: Date | null = null;
    for (const raw of dates) {
        if (!raw) continue;
        const d = raw instanceof Date ? raw : new Date(raw);
        if (Number.isNaN(d.getTime())) continue;
        if (!best || d.getTime() > best.getTime()) best = d;
    }
    return best;
}

@Injectable()
export class SpecialProjectService {
    constructor(private readonly repo: SpecialProjectRepository) {}

    // ------------------------------------------------------------------------
    // PROJECTS
    // ------------------------------------------------------------------------

    async listProjects(query: SearchSpecialProjectDto = {}) {
        return this.repo.findProjects(query);
    }

    async getProject(projectId: number) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) {
            throw new NotFoundException(`Special project #${projectId} not found`);
        }
        return project;
    }

    async listMyAssignments(empno: string, fiscalYear?: number) {
        const cleanEmp = String(empno || '').trim();
        if (!cleanEmp) {
            throw new BadRequestException('Employee number is required');
        }
        const projects = await this.repo.findProjects({
            FISCAL_YEAR: fiscalYear,
            PIC_EMPNO: cleanEmp,
        });
        return projects.map((project) => {
            const tasks = Array.isArray(project.tasks) ? project.tasks : [];
            const pics = Array.isArray(project.pics) ? project.pics : [];
            const myTasks = tasks.filter(
                (t) => String(t.PIC_EMPNO || '').trim() === cleanEmp,
            );
            const isOwner = String(project.OWNER_EMPNO || '').trim() === cleanEmp;
            const isProjectPic = pics.some(
                (pic) => String(pic.EMPNO || '').trim() === cleanEmp,
            );
            return {
                ...project,
                isOwner,
                isProjectPic,
                myTasks,
            };
        });
    }

    async createProject(dto: CreateSpecialProjectDto) {
        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        const fiscalYear = Number(dto.FISCAL_YEAR);
        const code = dto.PROJECT_CODE?.trim()
            ? dto.PROJECT_CODE.trim().toUpperCase()
            : await this.generateProjectCode(fiscalYear);

        const existing = await this.repo.findProjectByCode(code);
        if (existing) {
            throw new ConflictException(`Project code "${code}" already exists`);
        }

        const saved = await this.repo.saveProject({
            PROJECT_CODE: code,
            FISCAL_YEAR: fiscalYear,
            PROJECT_NAME: dto.PROJECT_NAME.trim(),
            DESCRIPTION: dto.DESCRIPTION?.trim() || null,
            CATEGORY: dto.CATEGORY?.trim().toUpperCase() || 'INFRA',
            PRIORITY: dto.PRIORITY || 'MEDIUM',
            SEC_CODE: dto.SEC_CODE?.trim().toUpperCase() || null,
            OWNER_EMPNO: dto.OWNER_EMPNO?.trim() || null,
            OWNER_NAME: dto.OWNER_NAME?.trim() || null,
            PLAN_START_DATE: parseOptionalDate(dto.PLAN_START_DATE),
            PLAN_END_DATE: parseOptionalDate(dto.PLAN_END_DATE),
            PLAN_HOURS: round2(dto.PLAN_HOURS ?? 0),
            ACTUAL_HOURS: 0,
            PROGRESS_PCT: 0,
            STATUS: dto.STATUS || 'NOT_STARTED',
            REMARK: dto.REMARK?.trim() || null,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        });

        if (Array.isArray(dto.pics) && dto.pics.length > 0) {
            await this.repo.replaceProjectPics(
                saved.PROJECT_ID,
                this.normalizeProjectPics(saved.PROJECT_ID, dto.pics, actor),
            );
        }

        if (Array.isArray(dto.tasks) && dto.tasks.length > 0) {
            const tasksPayload: Partial<SPECIAL_PROJECT_TASK>[] = dto.tasks.map(
                (t, idx) => ({
                    PROJECT_ID: saved.PROJECT_ID,
                    TASK_SEQ: t.TASK_SEQ ?? idx + 1,
                    TASK_NAME: t.TASK_NAME.trim(),
                    TASK_DETAIL: t.TASK_DETAIL?.trim() || null,
                    PIC_EMPNO: t.PIC_EMPNO?.trim() || saved.OWNER_EMPNO || null,
                    PIC_NAME: t.PIC_NAME?.trim() || saved.OWNER_NAME || null,
                    SEC_CODE:
                        t.SEC_CODE?.trim().toUpperCase() ||
                        saved.SEC_CODE ||
                        null,
                    PLAN_START_DATE: parseOptionalDate(t.PLAN_START_DATE),
                    PLAN_END_DATE: parseOptionalDate(t.PLAN_END_DATE),
                    PLAN_HOURS: round2(t.PLAN_HOURS ?? 0),
                    ACTUAL_HOURS: 0,
                    PROGRESS_PCT: clampPct(t.PROGRESS_PCT ?? 0),
                    STATUS: t.STATUS || 'NOT_STARTED',
                    CREATED_BY: actor,
                    UPDATED_BY: actor,
                }),
            );
            await this.repo.saveTasks(tasksPayload);
            await this.recalculateProjectRollup(saved.PROJECT_ID, actor);
        }

        return this.getProject(saved.PROJECT_ID);
    }

    async updateProject(projectId: number, dto: UpdateSpecialProjectDto) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) {
            throw new NotFoundException(`Special project #${projectId} not found`);
        }

        const actor = dto.UPDATED_BY?.trim() || 'SYSTEM';

        if (dto.PROJECT_CODE?.trim()) {
            const nextCode = dto.PROJECT_CODE.trim().toUpperCase();
            if (nextCode !== project.PROJECT_CODE) {
                const dup = await this.repo.findProjectByCode(nextCode, projectId);
                if (dup) {
                    throw new ConflictException(
                        `Project code "${nextCode}" already exists`,
                    );
                }
                project.PROJECT_CODE = nextCode;
            }
        }

        if (dto.FISCAL_YEAR != null) project.FISCAL_YEAR = Number(dto.FISCAL_YEAR);
        if (dto.PROJECT_NAME !== undefined)
            project.PROJECT_NAME = dto.PROJECT_NAME.trim();
        if (dto.DESCRIPTION !== undefined)
            project.DESCRIPTION = dto.DESCRIPTION?.trim() || null;
        if (dto.CATEGORY !== undefined)
            project.CATEGORY = dto.CATEGORY?.trim().toUpperCase() || 'INFRA';
        if (dto.PRIORITY !== undefined) project.PRIORITY = dto.PRIORITY;
        if (dto.SEC_CODE !== undefined)
            project.SEC_CODE = dto.SEC_CODE?.trim().toUpperCase() || null;
        if (dto.OWNER_EMPNO !== undefined)
            project.OWNER_EMPNO = dto.OWNER_EMPNO?.trim() || null;
        if (dto.OWNER_NAME !== undefined)
            project.OWNER_NAME = dto.OWNER_NAME?.trim() || null;
        if (dto.PLAN_START_DATE !== undefined)
            project.PLAN_START_DATE = parseOptionalDate(dto.PLAN_START_DATE);
        if (dto.PLAN_END_DATE !== undefined)
            project.PLAN_END_DATE = parseOptionalDate(dto.PLAN_END_DATE);
        if (dto.ACTUAL_START_DATE !== undefined)
            project.ACTUAL_START_DATE = parseOptionalDate(dto.ACTUAL_START_DATE);
        if (dto.ACTUAL_END_DATE !== undefined)
            project.ACTUAL_END_DATE = parseOptionalDate(dto.ACTUAL_END_DATE);
        if (dto.PLAN_HOURS !== undefined)
            project.PLAN_HOURS = round2(dto.PLAN_HOURS);
        if (dto.PROGRESS_PCT !== undefined)
            project.PROGRESS_PCT = clampPct(dto.PROGRESS_PCT);
        if (dto.STATUS !== undefined) {
            project.STATUS = dto.STATUS;
            if (dto.STATUS === 'COMPLETED') {
                project.PROGRESS_PCT = 100;
                if (!project.ACTUAL_END_DATE) project.ACTUAL_END_DATE = new Date();
            }
        }
        if (dto.REMARK !== undefined) project.REMARK = dto.REMARK?.trim() || null;
        project.UPDATED_BY = actor;

        await this.repo.saveProject(project);
        if (dto.pics !== undefined) {
            await this.repo.replaceProjectPics(
                projectId,
                this.normalizeProjectPics(projectId, dto.pics, actor),
            );
        }
        return this.getProject(projectId);
    }

    private normalizeProjectPics(
        projectId: number,
        pics: SpecialProjectPicInputDto[] = [],
        actor = 'SYSTEM',
    ): Partial<SPECIAL_PROJECT_PIC>[] {
        const seen = new Set<string>();
        const result: Partial<SPECIAL_PROJECT_PIC>[] = [];
        for (const item of pics) {
            const empno = String(item?.EMPNO || '').trim();
            if (!empno || seen.has(empno)) continue;
            seen.add(empno);
            result.push({
                PROJECT_ID: projectId,
                EMPNO: empno,
                EMP_NAME: item.EMP_NAME?.trim() || null,
                SEC_CODE: item.SEC_CODE?.trim().toUpperCase() || null,
                ROLE: item.ROLE || 'MEMBER',
                CREATED_BY: actor,
            });
        }
        return result;
    }

    async deleteProject(projectId: number) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) {
            throw new NotFoundException(`Special project #${projectId} not found`);
        }
        await this.repo.deleteProject(projectId);
        return { deleted: true, PROJECT_ID: projectId };
    }

    // ------------------------------------------------------------------------
    // TASKS / MILESTONES
    // ------------------------------------------------------------------------

    async createTask(projectId: number, dto: CreateSpecialProjectTaskDto) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) {
            throw new NotFoundException(`Special project #${projectId} not found`);
        }

        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        const seq = dto.TASK_SEQ ?? (await this.repo.getNextTaskSeq(projectId));
        const pct = clampPct(dto.PROGRESS_PCT ?? 0);
        const status: SpecialProjectStatus =
            dto.STATUS ||
            (pct >= 100 ? 'COMPLETED' : pct > 0 ? 'ONGOING' : 'NOT_STARTED');

        const saved = await this.repo.saveTask({
            PROJECT_ID: projectId,
            TASK_SEQ: seq,
            TASK_NAME: dto.TASK_NAME.trim(),
            TASK_DETAIL: dto.TASK_DETAIL?.trim() || null,
            PIC_EMPNO: dto.PIC_EMPNO?.trim() || project.OWNER_EMPNO || null,
            PIC_NAME: dto.PIC_NAME?.trim() || project.OWNER_NAME || null,
            SEC_CODE:
                dto.SEC_CODE?.trim().toUpperCase() || project.SEC_CODE || null,
            PLAN_START_DATE: parseOptionalDate(dto.PLAN_START_DATE),
            PLAN_END_DATE: parseOptionalDate(dto.PLAN_END_DATE),
            PLAN_HOURS: round2(dto.PLAN_HOURS ?? 0),
            ACTUAL_HOURS: 0,
            PROGRESS_PCT: status === 'COMPLETED' ? 100 : pct,
            STATUS: status,
            ACTUAL_END_DATE: status === 'COMPLETED' ? new Date() : null,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        });

        await this.recalculateProjectRollup(projectId, actor);
        return saved;
    }

    async bulkCreateTasks(
        projectId: number,
        dto: BulkCreateSpecialProjectTasksDto,
    ) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) {
            throw new NotFoundException(`Special project #${projectId} not found`);
        }

        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        const items = Array.isArray(dto.tasks) ? dto.tasks : [];
        if (!items.length) {
            throw new BadRequestException('At least one task is required');
        }

        if (dto.replaceExisting) {
            await this.repo.deleteTasksByProject(projectId);
        }

        const startSeq = dto.replaceExisting
            ? 1
            : await this.repo.getNextTaskSeq(projectId);

        const payload: Partial<SPECIAL_PROJECT_TASK>[] = items.map((t, idx) => {
            const pct = clampPct(t.PROGRESS_PCT ?? 0);
            const status: SpecialProjectStatus =
                t.STATUS ||
                (pct >= 100 ? 'COMPLETED' : pct > 0 ? 'ONGOING' : 'NOT_STARTED');
            return {
                PROJECT_ID: projectId,
                TASK_SEQ:
                    t.TASK_SEQ != null && Number.isFinite(Number(t.TASK_SEQ))
                        ? Number(t.TASK_SEQ)
                        : startSeq + idx,
                TASK_NAME: t.TASK_NAME.trim(),
                TASK_DETAIL: t.TASK_DETAIL?.trim() || null,
                PIC_EMPNO: t.PIC_EMPNO?.trim() || project.OWNER_EMPNO || null,
                PIC_NAME: t.PIC_NAME?.trim() || project.OWNER_NAME || null,
                SEC_CODE:
                    t.SEC_CODE?.trim().toUpperCase() || project.SEC_CODE || null,
                PLAN_START_DATE: parseOptionalDate(t.PLAN_START_DATE),
                PLAN_END_DATE: parseOptionalDate(t.PLAN_END_DATE),
                PLAN_HOURS: round2(t.PLAN_HOURS ?? 0),
                ACTUAL_HOURS: 0,
                PROGRESS_PCT: status === 'COMPLETED' ? 100 : pct,
                STATUS: status,
                ACTUAL_END_DATE: status === 'COMPLETED' ? new Date() : null,
                CREATED_BY: t.CREATED_BY?.trim() || actor,
                UPDATED_BY: t.CREATED_BY?.trim() || actor,
            };
        });

        const saved = await this.repo.saveTasks(payload);

        const subItemsPayload: Partial<SPECIAL_PROJECT_TASK_ITEM>[] = [];
        saved.forEach((savedTask, taskIdx) => {
            const rawItems = items[taskIdx]?.items;
            if (!Array.isArray(rawItems) || !rawItems.length) return;
            rawItems.forEach((it, itemIdx) => {
                if (!it?.ITEM_NAME?.trim()) return;
                subItemsPayload.push({
                    TASK_ID: savedTask.TASK_ID,
                    PROJECT_ID: projectId,
                    ITEM_SEQ:
                        it.ITEM_SEQ != null && Number.isFinite(Number(it.ITEM_SEQ))
                            ? Number(it.ITEM_SEQ)
                            : itemIdx + 1,
                    ITEM_NAME: it.ITEM_NAME.trim(),
                    TARGET_REF: it.TARGET_REF?.trim() || null,
                    PLAN_DATE: parseOptionalDate(it.PLAN_DATE),
                    PLAN_HOURS: round2(it.PLAN_HOURS ?? 0),
                    STATUS: it.STATUS || 'PENDING',
                    REMARK: it.REMARK?.trim() || null,
                    CREATED_BY: it.CREATED_BY?.trim() || actor,
                    UPDATED_BY: it.CREATED_BY?.trim() || actor,
                });
            });
        });

        const savedSubItems = subItemsPayload.length
            ? await this.repo.saveTaskItems(subItemsPayload)
            : [];

        await this.recalculateProjectRollup(projectId, actor);
        return {
            imported: saved.length,
            importedItems: savedSubItems.length,
            tasks: saved,
        };
    }

    async updateTask(taskId: number, dto: UpdateSpecialProjectTaskDto) {
        const task = await this.repo.findTaskById(taskId);
        if (!task) {
            throw new NotFoundException(`Task #${taskId} not found`);
        }

        const actor = dto.UPDATED_BY?.trim() || 'SYSTEM';

        if (dto.TASK_SEQ !== undefined) task.TASK_SEQ = Number(dto.TASK_SEQ);
        if (dto.TASK_NAME !== undefined) task.TASK_NAME = dto.TASK_NAME.trim();
        if (dto.TASK_DETAIL !== undefined)
            task.TASK_DETAIL = dto.TASK_DETAIL?.trim() || null;
        if (dto.PIC_EMPNO !== undefined)
            task.PIC_EMPNO = dto.PIC_EMPNO?.trim() || null;
        if (dto.PIC_NAME !== undefined)
            task.PIC_NAME = dto.PIC_NAME?.trim() || null;
        if (dto.SEC_CODE !== undefined)
            task.SEC_CODE = dto.SEC_CODE?.trim().toUpperCase() || null;
        if (dto.PLAN_START_DATE !== undefined)
            task.PLAN_START_DATE = parseOptionalDate(dto.PLAN_START_DATE);
        if (dto.PLAN_END_DATE !== undefined)
            task.PLAN_END_DATE = parseOptionalDate(dto.PLAN_END_DATE);
        if (dto.ACTUAL_START_DATE !== undefined)
            task.ACTUAL_START_DATE = parseOptionalDate(dto.ACTUAL_START_DATE);
        if (dto.ACTUAL_END_DATE !== undefined)
            task.ACTUAL_END_DATE = parseOptionalDate(dto.ACTUAL_END_DATE);
        if (dto.PLAN_HOURS !== undefined) task.PLAN_HOURS = round2(dto.PLAN_HOURS);
        if (dto.PROGRESS_PCT !== undefined) {
            task.PROGRESS_PCT = clampPct(dto.PROGRESS_PCT);
        }
        if (dto.STATUS !== undefined) {
            task.STATUS = dto.STATUS;
            if (dto.STATUS === 'COMPLETED') {
                task.PROGRESS_PCT = 100;
                if (!task.ACTUAL_END_DATE) task.ACTUAL_END_DATE = new Date();
            }
        } else if (dto.PROGRESS_PCT !== undefined) {
            if (task.PROGRESS_PCT >= 100) {
                task.STATUS = 'COMPLETED';
                if (!task.ACTUAL_END_DATE) task.ACTUAL_END_DATE = new Date();
            } else if (task.PROGRESS_PCT > 0 && task.STATUS === 'NOT_STARTED') {
                task.STATUS = 'ONGOING';
                if (!task.ACTUAL_START_DATE) task.ACTUAL_START_DATE = new Date();
            }
        }
        task.UPDATED_BY = actor;

        const saved = await this.repo.saveTask(task);
        await this.recalculateProjectRollup(task.PROJECT_ID, actor);
        return saved;
    }

    async deleteTask(taskId: number) {
        const task = await this.repo.findTaskById(taskId);
        if (!task) {
            throw new NotFoundException(`Task #${taskId} not found`);
        }
        const projectId = task.PROJECT_ID;
        await this.repo.deleteTask(taskId);
        await this.recalculateProjectRollup(projectId, 'SYSTEM');
        return { deleted: true, TASK_ID: taskId, PROJECT_ID: projectId };
    }

    // ------------------------------------------------------------------------
    // TASK SUB-ITEMS (PIC-LEVEL DETAILED PLAN)
    // ------------------------------------------------------------------------

    async createTaskItem(taskId: number, dto: CreateSpecialProjectTaskItemDto) {
        const task = await this.repo.findTaskById(taskId);
        if (!task) {
            throw new NotFoundException(`Task #${taskId} not found`);
        }

        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        const seq =
            dto.ITEM_SEQ != null && Number.isFinite(Number(dto.ITEM_SEQ))
                ? Number(dto.ITEM_SEQ)
                : await this.repo.getNextTaskItemSeq(taskId);

        const status = dto.STATUS || 'PENDING';
        const pct =
            status === 'DONE'
                ? 100
                : clampPct(dto.PROGRESS_PCT ?? 0);

        const saved = await this.repo.saveTaskItem({
            TASK_ID: taskId,
            PROJECT_ID: task.PROJECT_ID,
            ITEM_SEQ: seq,
            ITEM_NAME: dto.ITEM_NAME.trim(),
            TARGET_REF: dto.TARGET_REF?.trim() || null,
            PLAN_DATE: parseOptionalDate(dto.PLAN_DATE),
            PLAN_HOURS: round2(dto.PLAN_HOURS ?? 0),
            PROGRESS_PCT: pct,
            STATUS: pct >= 100 ? 'DONE' : status,
            REMARK: dto.REMARK?.trim() || null,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        });

        await this.recalculateTaskRollup(taskId, undefined, actor);
        await this.recalculateProjectRollup(task.PROJECT_ID, actor);
        return saved;
    }

    async bulkCreateTaskItems(
        taskId: number,
        dto: BulkCreateSpecialProjectTaskItemsDto,
    ) {
        const task = await this.repo.findTaskById(taskId);
        if (!task) {
            throw new NotFoundException(`Task #${taskId} not found`);
        }

        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        const items = Array.isArray(dto.items) ? dto.items : [];
        if (!items.length) {
            throw new BadRequestException('At least one sub-plan item is required');
        }

        if (dto.replaceExisting) {
            await this.repo.deleteTaskItemsByTask(taskId);
        }

        const startSeq = dto.replaceExisting
            ? 1
            : await this.repo.getNextTaskItemSeq(taskId);

        const payload: Partial<SPECIAL_PROJECT_TASK_ITEM>[] = items.map(
            (it, idx) => {
                const status = it.STATUS || 'PENDING';
                const pct =
                    status === 'DONE'
                        ? 100
                        : clampPct(it.PROGRESS_PCT ?? 0);
                return {
                    TASK_ID: taskId,
                    PROJECT_ID: task.PROJECT_ID,
                    ITEM_SEQ:
                        it.ITEM_SEQ != null && Number.isFinite(Number(it.ITEM_SEQ))
                            ? Number(it.ITEM_SEQ)
                            : startSeq + idx,
                    ITEM_NAME: it.ITEM_NAME.trim(),
                    TARGET_REF: it.TARGET_REF?.trim() || null,
                    PLAN_DATE: parseOptionalDate(it.PLAN_DATE),
                    PLAN_HOURS: round2(it.PLAN_HOURS ?? 0),
                    PROGRESS_PCT: pct,
                    STATUS: pct >= 100 ? 'DONE' : status,
                    REMARK: it.REMARK?.trim() || null,
                    CREATED_BY: it.CREATED_BY?.trim() || actor,
                    UPDATED_BY: it.CREATED_BY?.trim() || actor,
                };
            },
        );

        const saved = await this.repo.saveTaskItems(payload);
        await this.recalculateTaskRollup(taskId, undefined, actor);
        await this.recalculateProjectRollup(task.PROJECT_ID, actor);
        return { imported: saved.length, items: saved };
    }

    async updateTaskItem(itemId: number, dto: UpdateSpecialProjectTaskItemDto) {
        const item = await this.repo.findTaskItemById(itemId);
        if (!item) {
            throw new NotFoundException(`Task item #${itemId} not found`);
        }

        const actor = dto.UPDATED_BY?.trim() || 'SYSTEM';

        if (dto.ITEM_SEQ !== undefined) item.ITEM_SEQ = Number(dto.ITEM_SEQ);
        if (dto.ITEM_NAME !== undefined) item.ITEM_NAME = dto.ITEM_NAME.trim();
        if (dto.TARGET_REF !== undefined)
            item.TARGET_REF = dto.TARGET_REF?.trim() || null;
        if (dto.PLAN_DATE !== undefined)
            item.PLAN_DATE = parseOptionalDate(dto.PLAN_DATE);
        if (dto.PLAN_HOURS !== undefined) item.PLAN_HOURS = round2(dto.PLAN_HOURS);
        if (dto.PROGRESS_PCT !== undefined) {
            item.PROGRESS_PCT = clampPct(dto.PROGRESS_PCT);
        }
        if (dto.STATUS !== undefined) {
            item.STATUS = dto.STATUS;
            if (dto.STATUS === 'DONE') item.PROGRESS_PCT = 100;
            else if (dto.STATUS === 'PENDING' && dto.PROGRESS_PCT === undefined) {
                item.PROGRESS_PCT = 0;
            }
        } else if (dto.PROGRESS_PCT !== undefined) {
            if (item.PROGRESS_PCT >= 100) item.STATUS = 'DONE';
            else if (item.PROGRESS_PCT > 0 && item.STATUS === 'PENDING') {
                item.STATUS = 'IN_PROGRESS';
            }
        }
        if (dto.REMARK !== undefined) item.REMARK = dto.REMARK?.trim() || null;
        item.UPDATED_BY = actor;

        const saved = await this.repo.saveTaskItem(item);
        await this.recalculateTaskRollup(item.TASK_ID, undefined, actor);
        await this.recalculateProjectRollup(item.PROJECT_ID, actor);
        return saved;
    }

    async deleteTaskItem(itemId: number) {
        const item = await this.repo.findTaskItemById(itemId);
        if (!item) {
            throw new NotFoundException(`Task item #${itemId} not found`);
        }
        await this.repo.deleteTaskItem(itemId);
        await this.recalculateTaskRollup(item.TASK_ID, undefined, 'SYSTEM');
        await this.recalculateProjectRollup(item.PROJECT_ID, 'SYSTEM');
        return {
            deleted: true,
            ITEM_ID: itemId,
            TASK_ID: item.TASK_ID,
            PROJECT_ID: item.PROJECT_ID,
        };
    }

    // ------------------------------------------------------------------------
    // WORK LOGS (PROGRESS UPDATES & ACTUAL HOURS)
    // ------------------------------------------------------------------------

    async createLog(projectId: number, dto: CreateSpecialProjectLogDto) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) {
            throw new NotFoundException(`Special project #${projectId} not found`);
        }

        const actor = dto.CREATED_BY?.trim() || dto.EMPNO.trim() || 'SYSTEM';
        let taskId: number | null = null;
        let itemId: number | null = null;
        if (dto.TASK_ID != null) {
            const task = await this.repo.findTaskById(Number(dto.TASK_ID));
            if (!task || task.PROJECT_ID !== projectId) {
                throw new BadRequestException(
                    `Task #${dto.TASK_ID} does not belong to project #${projectId}`,
                );
            }
            taskId = task.TASK_ID;
        }
        if (dto.ITEM_ID != null) {
            const item = await this.repo.findTaskItemById(Number(dto.ITEM_ID));
            if (!item || item.PROJECT_ID !== projectId) {
                throw new BadRequestException(
                    `Task item #${dto.ITEM_ID} does not belong to project #${projectId}`,
                );
            }
            if (taskId != null && item.TASK_ID !== taskId) {
                throw new BadRequestException(
                    `Task item #${dto.ITEM_ID} does not belong to task #${taskId}`,
                );
            }
            taskId = item.TASK_ID;
            itemId = item.ITEM_ID;
        }

        const workDate = parseOptionalDate(dto.WORK_DATE);
        if (!workDate) {
            throw new BadRequestException('WORK_DATE is required');
        }

        const saved = await this.repo.saveLog({
            PROJECT_ID: projectId,
            TASK_ID: taskId,
            ITEM_ID: itemId,
            EMPNO: dto.EMPNO.trim(),
            EMP_NAME: dto.EMP_NAME?.trim() || null,
            SEC_CODE: dto.SEC_CODE?.trim().toUpperCase() || project.SEC_CODE || null,
            WORK_DATE: workDate,
            HOURS_SPENT: round2(dto.HOURS_SPENT),
            PROGRESS_PCT:
                dto.PROGRESS_PCT != null ? clampPct(dto.PROGRESS_PCT) : null,
            WORK_DETAIL: dto.WORK_DETAIL.trim(),
            CREATED_BY: actor,
            UPDATED_BY: actor,
        });

        if (itemId != null && dto.PROGRESS_PCT != null) {
            await this.updateTaskItemProgressFromLog(
                itemId,
                clampPct(dto.PROGRESS_PCT),
                actor,
            );
        }

        if (taskId != null) {
            await this.recalculateTaskRollup(
                taskId,
                itemId == null && dto.PROGRESS_PCT != null
                    ? clampPct(dto.PROGRESS_PCT)
                    : undefined,
                actor,
            );
        }
        await this.recalculateProjectRollup(
            projectId,
            actor,
            taskId == null && dto.PROGRESS_PCT != null
                ? clampPct(dto.PROGRESS_PCT)
                : undefined,
        );

        return saved;
    }

    async updateLog(logId: number, dto: UpdateSpecialProjectLogDto) {
        const log = await this.repo.findLogById(logId);
        if (!log) {
            throw new NotFoundException(`Work log #${logId} not found`);
        }

        const prevTaskId = log.TASK_ID;
        const actor = dto.UPDATED_BY?.trim() || 'SYSTEM';

        if (dto.TASK_ID !== undefined) {
            if (dto.TASK_ID === null) {
                log.TASK_ID = null;
                log.ITEM_ID = null;
            } else {
                const task = await this.repo.findTaskById(Number(dto.TASK_ID));
                if (!task || task.PROJECT_ID !== log.PROJECT_ID) {
                    throw new BadRequestException(
                        `Task #${dto.TASK_ID} does not belong to project #${log.PROJECT_ID}`,
                    );
                }
                if (log.TASK_ID !== task.TASK_ID) {
                    log.ITEM_ID = null;
                }
                log.TASK_ID = task.TASK_ID;
            }
        }
        if (dto.ITEM_ID !== undefined) {
            if (dto.ITEM_ID === null) {
                log.ITEM_ID = null;
            } else {
                const item = await this.repo.findTaskItemById(Number(dto.ITEM_ID));
                if (!item || item.PROJECT_ID !== log.PROJECT_ID) {
                    throw new BadRequestException(
                        `Task item #${dto.ITEM_ID} does not belong to project #${log.PROJECT_ID}`,
                    );
                }
                if (log.TASK_ID != null && item.TASK_ID !== log.TASK_ID) {
                    throw new BadRequestException(
                        `Task item #${dto.ITEM_ID} does not belong to task #${log.TASK_ID}`,
                    );
                }
                log.TASK_ID = item.TASK_ID;
                log.ITEM_ID = item.ITEM_ID;
            }
        }
        if (dto.EMPNO !== undefined) log.EMPNO = dto.EMPNO.trim();
        if (dto.EMP_NAME !== undefined) log.EMP_NAME = dto.EMP_NAME?.trim() || null;
        if (dto.SEC_CODE !== undefined)
            log.SEC_CODE = dto.SEC_CODE?.trim().toUpperCase() || null;
        if (dto.WORK_DATE !== undefined) {
            const parsed = parseOptionalDate(dto.WORK_DATE);
            if (parsed) log.WORK_DATE = parsed;
        }
        if (dto.HOURS_SPENT !== undefined)
            log.HOURS_SPENT = round2(dto.HOURS_SPENT);
        if (dto.PROGRESS_PCT !== undefined) {
            log.PROGRESS_PCT =
                dto.PROGRESS_PCT != null ? clampPct(dto.PROGRESS_PCT) : null;
        }
        if (dto.WORK_DETAIL !== undefined)
            log.WORK_DETAIL = dto.WORK_DETAIL.trim();
        log.UPDATED_BY = actor;

        const saved = await this.repo.saveLog(log);

        if (saved.ITEM_ID != null && dto.PROGRESS_PCT != null) {
            await this.updateTaskItemProgressFromLog(
                saved.ITEM_ID,
                clampPct(dto.PROGRESS_PCT),
                actor,
            );
        }

        if (prevTaskId && prevTaskId !== saved.TASK_ID) {
            await this.recalculateTaskRollup(prevTaskId, undefined, actor);
        }
        if (saved.TASK_ID != null) {
            await this.recalculateTaskRollup(
                saved.TASK_ID,
                saved.ITEM_ID == null && dto.PROGRESS_PCT != null
                    ? clampPct(dto.PROGRESS_PCT)
                    : undefined,
                actor,
            );
        }
        await this.recalculateProjectRollup(
            log.PROJECT_ID,
            actor,
            saved.TASK_ID == null && dto.PROGRESS_PCT != null
                ? clampPct(dto.PROGRESS_PCT)
                : undefined,
        );

        return saved;
    }

    async deleteLog(logId: number) {
        const log = await this.repo.findLogById(logId);
        if (!log) {
            throw new NotFoundException(`Work log #${logId} not found`);
        }
        const { PROJECT_ID: projectId, TASK_ID: taskId } = log;
        await this.repo.deleteLog(logId);

        if (taskId != null) {
            await this.recalculateTaskRollup(taskId, undefined, 'SYSTEM');
        }
        await this.recalculateProjectRollup(projectId, 'SYSTEM');

        return { deleted: true, LOG_ID: logId, PROJECT_ID: projectId };
    }

    // ------------------------------------------------------------------------
    // ROLLUP HELPERS
    // ------------------------------------------------------------------------

    private async generateProjectCode(fiscalYear: number): Promise<string> {
        const baseCount = await this.repo.countProjectsByYear(fiscalYear);
        for (let seq = baseCount + 1; seq <= baseCount + 50; seq++) {
            const candidate = `SP-${fiscalYear}-${String(seq).padStart(3, '0')}`;
            const exists = await this.repo.findProjectByCode(candidate);
            if (!exists) return candidate;
        }
        return `SP-${fiscalYear}-${Date.now().toString().slice(-4)}`;
    }

    private async updateTaskItemProgressFromLog(
        itemId: number,
        progressPct: number,
        actor: string,
    ) {
        const item = await this.repo.findTaskItemById(itemId);
        if (!item) return;
        item.PROGRESS_PCT = clampPct(progressPct);
        if (item.STATUS !== 'CANCELED') {
            if (item.PROGRESS_PCT >= 100) item.STATUS = 'DONE';
            else if (item.PROGRESS_PCT > 0) item.STATUS = 'IN_PROGRESS';
        }
        item.UPDATED_BY = actor;
        await this.repo.saveTaskItem(item);
    }

    private async recalculateTaskRollup(
        taskId: number,
        explicitProgressPct: number | undefined,
        actor: string,
    ) {
        const task = await this.repo.findTaskById(taskId);
        if (!task) return;

        const logs = await this.repo.findLogsByTask(taskId);
        const totalHours = round2(
            logs.reduce((sum, l) => sum + (Number(l.HOURS_SPENT) || 0), 0),
        );
        task.ACTUAL_HOURS = totalHours;

        const earliestWork = minDate(logs.map((l) => l.WORK_DATE));
        if (earliestWork && !task.ACTUAL_START_DATE) {
            task.ACTUAL_START_DATE = earliestWork;
        }

        if (explicitProgressPct !== undefined) {
            task.PROGRESS_PCT = clampPct(explicitProgressPct);
        } else {
            const items = await this.repo.findTaskItemsByTask(taskId);
            const activeItems = (Array.isArray(items) ? items : []).filter(
                (it) => it.STATUS !== 'CANCELED',
            );
            if (activeItems.length > 0) {
                const sumItemPlan = round2(
                    activeItems.reduce(
                        (sum, it) => sum + (Number(it.PLAN_HOURS) || 0),
                        0,
                    ),
                );
                if (sumItemPlan > 0) {
                    const weighted = activeItems.reduce(
                        (sum, it) =>
                            sum +
                            (Number(it.PLAN_HOURS) || 0) *
                                (Number(it.PROGRESS_PCT) || 0),
                        0,
                    );
                    task.PROGRESS_PCT = clampPct(weighted / sumItemPlan);
                } else {
                    const avg =
                        activeItems.reduce(
                            (sum, it) => sum + (Number(it.PROGRESS_PCT) || 0),
                            0,
                        ) / activeItems.length;
                    task.PROGRESS_PCT = clampPct(avg);
                }
            }
        }

        if (task.STATUS !== 'CANCELED' && task.STATUS !== 'HOLD') {
            if (task.PROGRESS_PCT >= 100) {
                task.STATUS = 'COMPLETED';
                task.ACTUAL_END_DATE =
                    task.ACTUAL_END_DATE ||
                    maxDate(logs.map((l) => l.WORK_DATE)) ||
                    new Date();
            } else if (totalHours > 0 || task.PROGRESS_PCT > 0) {
                task.STATUS = 'ONGOING';
                task.ACTUAL_END_DATE = null;
            }
        }
        task.UPDATED_BY = actor;
        await this.repo.saveTask(task);
    }

    private async recalculateProjectRollup(
        projectId: number,
        actor: string,
        directProgressPct?: number,
    ) {
        const project = await this.repo.findProjectById(projectId);
        if (!project) return;

        const tasks = await this.repo.findTasksByProject(projectId);
        const logs = await this.repo.findLogsByProject(projectId);

        const totalActualHours = round2(
            logs.reduce((sum, l) => sum + (Number(l.HOURS_SPENT) || 0), 0),
        );
        project.ACTUAL_HOURS = totalActualHours;

        const activeTasks = tasks.filter((t) => t.STATUS !== 'CANCELED');

        if (activeTasks.length > 0) {
            const sumTaskPlan = round2(
                activeTasks.reduce((sum, t) => sum + (Number(t.PLAN_HOURS) || 0), 0),
            );
            if (sumTaskPlan > 0) {
                project.PLAN_HOURS = sumTaskPlan;
                const weighted = activeTasks.reduce(
                    (sum, t) =>
                        sum +
                        (Number(t.PLAN_HOURS) || 0) * (Number(t.PROGRESS_PCT) || 0),
                    0,
                );
                project.PROGRESS_PCT = clampPct(weighted / sumTaskPlan);
            } else {
                const avg =
                    activeTasks.reduce(
                        (sum, t) => sum + (Number(t.PROGRESS_PCT) || 0),
                        0,
                    ) / activeTasks.length;
                project.PROGRESS_PCT = clampPct(avg);
            }
        } else if (directProgressPct !== undefined) {
            project.PROGRESS_PCT = clampPct(directProgressPct);
        }

        const earliestStart = minDate([
            project.ACTUAL_START_DATE,
            ...tasks.map((t) => t.ACTUAL_START_DATE),
            ...logs.map((l) => l.WORK_DATE),
        ]);
        if (earliestStart) {
            project.ACTUAL_START_DATE = earliestStart;
        }

        if (project.STATUS !== 'CANCELED' && project.STATUS !== 'HOLD') {
            if (project.PROGRESS_PCT >= 100) {
                project.STATUS = 'COMPLETED';
                project.ACTUAL_END_DATE =
                    project.ACTUAL_END_DATE ||
                    maxDate([
                        ...tasks.map((t) => t.ACTUAL_END_DATE),
                        ...logs.map((l) => l.WORK_DATE),
                    ]) ||
                    new Date();
            } else if (totalActualHours > 0 || project.PROGRESS_PCT > 0) {
                project.STATUS = 'ONGOING';
                project.ACTUAL_END_DATE = null;
            }
        }

        project.UPDATED_BY = actor;
        await this.repo.saveProject(project);
    }
}
