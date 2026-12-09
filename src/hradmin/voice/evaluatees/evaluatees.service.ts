import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, Repository } from 'typeorm';

import { VOICE_ASSIGNMENTS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENTS.entity';
import { VOICE_AUDIT_LOGS } from 'src/common/Entities/hradmin/table/VOICE_AUDIT_LOGS.entity';
import { VOICE_EVALUATEE_PEERS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATEE_PEERS.entity';
import { VOICE_EVALUATEE_SUBS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATEE_SUBS.entity';
import { VOICE_EVALUATION_FORMS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_FORMS.entity';
import { VOICE_EVALUATION_PERIODS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_PERIODS.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';
import { VOICE_POSITION_CONFIGS } from 'src/common/Entities/hradmin/table/VOICE_POSITION_CONFIGS.entity';

import {
    resolveVoiceActor,
    VoiceAuditContext,
    writeVoiceAuditLog,
} from '../shared/voice-audit.util';
import { DatabaseService } from 'src/hradmin/masterkey/database.service';
import {
    VoiceEmployeeInfo,
    VoiceEmployeeLookupService,
} from '../shared/voice-employee-lookup.service';
import {
    decryptVoiceValue,
    encryptVoiceValue,
    hashVoiceValue,
    normalizeEmpno,
} from '../shared/voice-crypto.util';
import {
    AddEvaluateeItemDto,
    AddEvaluateesDto,
    BulkUpdateEvaluateesDto,
    DeleteEvaluateesDto,
    ImportEvaluateesDto,
    PeerInputDto,
    UpsertEvaluateeDto,
} from './dto/evaluatees.dto';

const VALID_CHANNELS = ['ONLINE', 'PAPER'] as const;
type EvaluationChannel = (typeof VALID_CHANNELS)[number];

const VOICE_EVALUATEE_ENTITIES = [
    VOICE_EVALUATION_PERIODS,
    VOICE_EVALUATION_FORMS,
    VOICE_PERIOD_EVALUATEES,
    VOICE_EVALUATEE_PEERS,
    VOICE_EVALUATEE_SUBS,
    VOICE_ASSIGNMENTS,
    VOICE_AUDIT_LOGS,
    VOICE_POSITION_CONFIGS,
];

const SNAPSHOT_PLAIN_FIELDS = [
    'SNAPSHOT_POS_CODE',
    'SNAPSHOT_POS_NAME',
    'SNAPSHOT_DIV_CODE',
    'SNAPSHOT_DIV_NAME',
    'SNAPSHOT_DEPT_CODE',
    'SNAPSHOT_DEPT_NAME',
    'SNAPSHOT_SEC_CODE',
    'SNAPSHOT_SEC_NAME',
] as const;

type EvaluateeFieldsDto = Omit<AddEvaluateeItemDto, 'EMPNO'> | UpsertEvaluateeDto;

export interface EvaluateePeerResponse extends VOICE_EVALUATEE_PEERS {
    PEER_EMPNO: string | null;
}

export interface AllowAdminEditingMap {
    SELF: boolean;
    MANAGER: boolean;
    PEERS: Record<string, boolean>;
    SUBORDINATE: boolean;
}

export interface EvaluateeResponse extends VOICE_PERIOD_EVALUATEES {
    EMPNO: string | null;
    SNAPSHOT_EMP_NAME: string | null;
    MANAGER_EMPNO: string | null;
    PEERS: EvaluateePeerResponse[];
    PEER_EMPNOS: string[];
    SAMPLED_SUBORDINATE_EMPNOS: string[];
    ALLOW_ADMIN_EDITING_MAP: AllowAdminEditingMap;
}

@Injectable()
export class EvaluateesService {
    constructor(
        private readonly dbService: DatabaseService,
        private readonly employeeLookup: VoiceEmployeeLookupService,
    ) {}

    async findAll(periodId: number, credentials: string): Promise<EvaluateeResponse[]> {
        return this.withVoiceConnection(credentials, async (ds) => {
            await this.ensurePeriodExists(ds, periodId);
            return this.loadPeriodEvaluatees(ds, periodId);
        });
    }

    async addEvaluatees(
        periodId: number,
        dto: AddEvaluateesDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<EvaluateeResponse[]> {
        if (!Array.isArray(dto?.ITEMS) || dto.ITEMS.length === 0) {
            throw new UnprocessableEntityException('ITEMS must be a non-empty array');
        }
        dto.ITEMS.forEach((item) => this.validateEvaluateeItem(item, true));

        const actor = resolveVoiceActor(dto.CREATED_BY, dto.UPDATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);
                const subRepo = manager.getRepository(VOICE_EVALUATEE_SUBS);

                const existingRows = await evalRepo.find({ where: { PERIOD_ID: periodId } });
                const existingHashes = new Set(existingRows.map((row) => row.EMPNO_HASH));
                const [posConfigByCode, employeeMap] = await Promise.all([
                    this.loadPositionConfigIdByCode(manager),
                    this.employeeLookup.lookupByEmpnos(dto.ITEMS.map((item) => item.EMPNO)),
                ]);

                const insertedIds: number[] = [];

                for (const item of dto.ITEMS) {
                    const empno = normalizeEmpno(item.EMPNO);
                    const empnoHash = hashVoiceValue(empno);
                    if (existingHashes.has(empnoHash)) continue;
                    existingHashes.add(empnoHash);

                    const enrichedItem = this.enrichWithEmployeeInfo(item, employeeMap.get(empno));
                    const payload = this.buildCreateEvaluateePayload(
                        periodId,
                        empno,
                        empnoHash,
                        enrichedItem,
                        actor,
                        now,
                        posConfigByCode,
                    );
                    const saved = await evalRepo.save(evalRepo.create(payload));
                    insertedIds.push(saved.EVALUATEE_ID);

                    const peers = this.normalizePeerInputs(empno, item.PEER_EMPNOS, item.PEERS);
                    await this.savePeers(peerRepo, saved.EVALUATEE_ID, peers, actor, now);

                    if (payload.SUBORDINATE_ENABLED === 1) {
                        const subEmpnos = this.normalizeSubordinateInputs(
                            empno,
                            item.SAMPLED_SUBORDINATE_EMPNOS,
                        );
                        await this.saveSampledSubordinates(
                            subRepo,
                            saved.EVALUATEE_ID,
                            subEmpnos,
                            payload.SUBORDINATE_CHANNEL,
                            actor,
                            now,
                        );
                    }
                }

                await this.syncAssignmentsForEvaluatees(manager, period, insertedIds, actor, now);
                await this.logAudit(
                    manager,
                    'ADD_EVALUATEES',
                    periodId,
                    actor,
                    audit,
                    `Added ${insertedIds.length} evaluatee(s) out of ${dto.ITEMS.length} requested`,
                );
            });

            return this.loadPeriodEvaluatees(ds, periodId);
        });
    }

    async upsertEvaluatee(
        periodId: number,
        rawEmpno: string,
        dto: UpsertEvaluateeDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<EvaluateeResponse> {
        const empno = this.validateEmpnoRequired(rawEmpno, 'empno');
        this.validateSubordinateRules(dto.SUBORDINATE_PERCENT, dto.SUBORDINATE_MIN_COUNT);
        this.validateChannelsForDto(dto, true);

        const empnoHash = hashVoiceValue(empno);
        const actor = resolveVoiceActor(dto.UPDATED_BY, dto.CREATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            const savedId = await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);
                const subRepo = manager.getRepository(VOICE_EVALUATEE_SUBS);

                const existing = await evalRepo.findOneBy({
                    PERIOD_ID: periodId,
                    EMPNO_HASH: empnoHash,
                });
                const [posConfigByCode, employeeMap] = await Promise.all([
                    this.loadPositionConfigIdByCode(manager),
                    this.employeeLookup.lookupByEmpnos([empno]),
                ]);
                const enrichedDto = this.enrichWithEmployeeInfo(dto, employeeMap.get(empno));

                let evaluateeId: number;
                let effectiveSubEnabled: number;
                let effectiveSubChannel: string;

                if (existing) {
                    const updatePayload = this.buildUpdateEvaluateePayload(
                        existing,
                        enrichedDto,
                        actor,
                        now,
                        false,
                        posConfigByCode,
                    );
                    await evalRepo.update({ EVALUATEE_ID: existing.EVALUATEE_ID }, updatePayload);
                    evaluateeId = existing.EVALUATEE_ID;
                    effectiveSubEnabled = updatePayload.SUBORDINATE_ENABLED!;
                    effectiveSubChannel =
                        updatePayload.SUBORDINATE_CHANNEL ?? existing.SUBORDINATE_CHANNEL;
                } else {
                    const createPayload = this.buildCreateEvaluateePayload(
                        periodId,
                        empno,
                        empnoHash,
                        enrichedDto,
                        actor,
                        now,
                        posConfigByCode,
                    );
                    const saved = await evalRepo.save(evalRepo.create(createPayload));
                    evaluateeId = saved.EVALUATEE_ID;
                    effectiveSubEnabled = createPayload.SUBORDINATE_ENABLED;
                    effectiveSubChannel = createPayload.SUBORDINATE_CHANNEL;
                }

                await peerRepo.delete({ EVALUATEE_ID: evaluateeId });
                const peers = this.normalizePeerInputs(
                    empno,
                    dto.PEER_EMPNOS,
                    dto.PEERS,
                    dto.PEER_CHANNELS,
                );
                await this.savePeers(peerRepo, evaluateeId, peers, actor, now);

                await subRepo.delete({ EVALUATEE_ID: evaluateeId });
                const subEmpnos =
                    effectiveSubEnabled === 1
                        ? this.normalizeSubordinateInputs(empno, dto.SAMPLED_SUBORDINATE_EMPNOS)
                        : [];
                await this.saveSampledSubordinates(
                    subRepo,
                    evaluateeId,
                    subEmpnos,
                    effectiveSubChannel,
                    actor,
                    now,
                );

                await this.syncAssignmentsForEvaluatees(manager, period, [evaluateeId], actor, now);
                await this.logAudit(
                    manager,
                    existing ? 'UPDATE_EVALUATEE' : 'CREATE_EVALUATEE',
                    periodId,
                    actor,
                    audit,
                    `Upserted evaluatee with ${peers.length} peer(s) and ${subEmpnos.length} sampled subordinate(s)`,
                    { TARGET_RECORD_ID: evaluateeId, TARGET_EMPNO_HASH: empnoHash },
                );

                return evaluateeId;
            });

            return this.loadSingleEvaluatee(ds, savedId);
        });
    }

    async bulkUpdate(
        periodId: number,
        dto: BulkUpdateEvaluateesDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<EvaluateeResponse[]> {
        const normalizedEmpnos = this.validateAndNormalizeEmpnos(dto?.EMPNOS);
        this.validateSubordinateRules(dto.SUBORDINATE_PERCENT, dto.SUBORDINATE_MIN_COUNT);

        const patch = dto.CHANNEL_PATCH;
        const selfChannel = this.validateOptionalChannel(patch?.SELF, 'CHANNEL_PATCH.SELF');
        const managerChannel = this.validateOptionalChannel(
            patch?.MANAGER,
            'CHANNEL_PATCH.MANAGER',
        );
        const peerAllChannel = this.validateOptionalChannel(
            patch?.PEER_ALL,
            'CHANNEL_PATCH.PEER_ALL',
        );
        const subordinateChannel = this.validateOptionalChannel(
            patch?.SUBORDINATE,
            'CHANNEL_PATCH.SUBORDINATE',
        );

        const empnoHashes = normalizedEmpnos.map((e) => hashVoiceValue(e));
        const actor = resolveVoiceActor(dto.UPDATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);

                const matched = await evalRepo.find({
                    where: { PERIOD_ID: periodId, EMPNO_HASH: In(empnoHashes) },
                });
                const matchedIds = matched.map((row) => row.EVALUATEE_ID);

                for (const row of matched) {
                    const updatePayload: Partial<VOICE_PERIOD_EVALUATEES> = {
                        UPDATED_BY: actor ?? row.UPDATED_BY,
                        UPDATED_AT: now,
                    };
                    if (dto.IS_INCLUDED !== undefined) {
                        updatePayload.IS_INCLUDED = dto.IS_INCLUDED ? 1 : 0;
                    }
                    if (dto.SELF_ENABLED !== undefined) {
                        updatePayload.SELF_ENABLED = dto.SELF_ENABLED ? 1 : 0;
                    }
                    if (dto.SUBORDINATE_ENABLED !== undefined) {
                        updatePayload.SUBORDINATE_ENABLED =
                            (row.SUBORDINATE_TOTAL_KNOWN ?? 0) === 0
                                ? 0
                                : dto.SUBORDINATE_ENABLED
                                  ? 1
                                  : 0;
                    }
                    if (dto.SUBORDINATE_PERCENT !== undefined) {
                        updatePayload.SUBORDINATE_PERCENT = dto.SUBORDINATE_PERCENT;
                    }
                    if (dto.SUBORDINATE_MIN_COUNT !== undefined) {
                        updatePayload.SUBORDINATE_MIN_COUNT = dto.SUBORDINATE_MIN_COUNT;
                    }
                    if (selfChannel !== undefined) updatePayload.SELF_CHANNEL = selfChannel;
                    if (managerChannel !== undefined) {
                        updatePayload.MANAGER_CHANNEL = managerChannel;
                    }
                    if (subordinateChannel !== undefined) {
                        updatePayload.SUBORDINATE_CHANNEL = subordinateChannel;
                    }

                    await evalRepo.update({ EVALUATEE_ID: row.EVALUATEE_ID }, updatePayload);
                }

                if (peerAllChannel !== undefined && matchedIds.length > 0) {
                    await peerRepo.update(
                        { EVALUATEE_ID: In(matchedIds) },
                        {
                            EVALUATION_CHANNEL: peerAllChannel,
                            UPDATED_BY: actor,
                            UPDATED_AT: now,
                        },
                    );
                }

                await this.syncAssignmentsForEvaluatees(manager, period, matchedIds, actor, now);
                await this.logAudit(
                    manager,
                    'BULK_UPDATE_EVALUATEES',
                    periodId,
                    actor,
                    audit,
                    `Bulk updated ${matchedIds.length} evaluatee(s)`,
                );
            });

            return this.loadPeriodEvaluatees(ds, periodId);
        });
    }

    async removeEvaluatees(
        periodId: number,
        dto: DeleteEvaluateesDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<EvaluateeResponse[]> {
        const normalizedEmpnos = this.validateAndNormalizeEmpnos(dto?.EMPNOS);
        const empnoHashes = normalizedEmpnos.map((e) => hashVoiceValue(e));
        const actor = resolveVoiceActor(dto.UPDATED_BY, audit?.actor);

        return this.withVoiceConnection(credentials, async (ds) => {
            await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const assignmentRepo = manager.getRepository(VOICE_ASSIGNMENTS);

                const matched = await evalRepo.find({
                    where: { PERIOD_ID: periodId, EMPNO_HASH: In(empnoHashes) },
                });
                if (matched.length === 0) return;

                const matchedIds = matched.map((row) => row.EVALUATEE_ID);
                const activeAssignmentCount = await assignmentRepo.count({
                    where: {
                        PERIOD_ID: periodId,
                        EVALUATEE_ID: In(matchedIds),
                        STATUS: In(['DRAFT', 'SUBMITTED']),
                    },
                });
                if (activeAssignmentCount > 0) {
                    throw new ConflictException(
                        'ไม่สามารถลบผู้ถูกประเมินได้ เนื่องจากมีการประเมินในสถานะ DRAFT หรือ SUBMITTED อยู่แล้ว',
                    );
                }

                await assignmentRepo.delete({ EVALUATEE_ID: In(matchedIds) });
                await manager
                    .getRepository(VOICE_EVALUATEE_PEERS)
                    .delete({ EVALUATEE_ID: In(matchedIds) });
                await manager
                    .getRepository(VOICE_EVALUATEE_SUBS)
                    .delete({ EVALUATEE_ID: In(matchedIds) });
                await evalRepo.delete({ EVALUATEE_ID: In(matchedIds) });

                await this.logAudit(
                    manager,
                    'DELETE_EVALUATEES',
                    periodId,
                    actor,
                    audit,
                    `Deleted ${matchedIds.length} evaluatee(s)`,
                );
            });

            return this.loadPeriodEvaluatees(ds, periodId);
        });
    }

    async importEvaluatees(
        periodId: number,
        dto: ImportEvaluateesDto,
        credentials: string,
        audit?: VoiceAuditContext,
    ): Promise<EvaluateeResponse[]> {
        if (!Array.isArray(dto?.ITEMS) || dto.ITEMS.length === 0) {
            throw new UnprocessableEntityException('ITEMS must be a non-empty array');
        }
        dto.ITEMS.forEach((item) => this.validateEvaluateeItem(item, false));

        const hasPeerColumn = Boolean(dto.HAS_PEER_COLUMN);
        const actor = resolveVoiceActor(dto.UPDATED_BY, dto.CREATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);
                const subRepo = manager.getRepository(VOICE_EVALUATEE_SUBS);

                const existingRows = await evalRepo.find({ where: { PERIOD_ID: periodId } });
                const existingByHash = new Map(existingRows.map((row) => [row.EMPNO_HASH, row]));
                const [posConfigByCode, employeeMap] = await Promise.all([
                    this.loadPositionConfigIdByCode(manager),
                    this.employeeLookup.lookupByEmpnos(dto.ITEMS.map((item) => item.EMPNO)),
                ]);

                const touchedIds = new Set<number>();
                let createdCount = 0;
                let updatedCount = 0;

                for (const item of dto.ITEMS) {
                    const empno = normalizeEmpno(item.EMPNO);
                    const empnoHash = hashVoiceValue(empno);
                    const existing = existingByHash.get(empnoHash);
                    const enrichedItem = this.enrichWithEmployeeInfo(item, employeeMap.get(empno));

                    let evaluateeId: number;
                    let effectiveSubEnabled: number;
                    let effectiveSubChannel: string;

                    if (existing) {
                        const updatePayload = this.buildUpdateEvaluateePayload(
                            existing,
                            enrichedItem,
                            actor,
                            now,
                            true,
                            posConfigByCode,
                        );
                        await evalRepo.update(
                            { EVALUATEE_ID: existing.EVALUATEE_ID },
                            updatePayload,
                        );
                        evaluateeId = existing.EVALUATEE_ID;
                        effectiveSubEnabled = updatePayload.SUBORDINATE_ENABLED!;
                        effectiveSubChannel = existing.SUBORDINATE_CHANNEL || 'ONLINE';
                        updatedCount++;
                    } else {
                        const createPayload = this.buildCreateEvaluateePayload(
                            periodId,
                            empno,
                            empnoHash,
                            enrichedItem,
                            actor,
                            now,
                            posConfigByCode,
                        );
                        const saved = await evalRepo.save(evalRepo.create(createPayload));
                        existingByHash.set(empnoHash, saved);
                        evaluateeId = saved.EVALUATEE_ID;
                        effectiveSubEnabled = createPayload.SUBORDINATE_ENABLED;
                        effectiveSubChannel = createPayload.SUBORDINATE_CHANNEL;
                        createdCount++;
                    }

                    if (hasPeerColumn) {
                        const existingPeers = await peerRepo.find({
                            where: { EVALUATEE_ID: evaluateeId },
                        });
                        const existingChannelByHash = new Map(
                            existingPeers.map((p) => [p.PEER_EMPNO_HASH, p.EVALUATION_CHANNEL]),
                        );
                        await peerRepo.delete({ EVALUATEE_ID: evaluateeId });
                        const peers = this.normalizePeerInputs(empno, item.PEER_EMPNOS, item.PEERS);
                        await this.savePeers(
                            peerRepo,
                            evaluateeId,
                            peers,
                            actor,
                            now,
                            existingChannelByHash,
                        );
                    }

                    if (item.SAMPLED_SUBORDINATE_EMPNOS !== undefined) {
                        await subRepo.delete({ EVALUATEE_ID: evaluateeId });
                        if (effectiveSubEnabled === 1) {
                            const subEmpnos = this.normalizeSubordinateInputs(
                                empno,
                                item.SAMPLED_SUBORDINATE_EMPNOS,
                            );
                            await this.saveSampledSubordinates(
                                subRepo,
                                evaluateeId,
                                subEmpnos,
                                effectiveSubChannel,
                                actor,
                                now,
                            );
                        }
                    }

                    touchedIds.add(evaluateeId);
                }

                await this.syncAssignmentsForEvaluatees(
                    manager,
                    period,
                    Array.from(touchedIds),
                    actor,
                    now,
                );
                await this.logAudit(
                    manager,
                    'IMPORT_EVALUATEES',
                    periodId,
                    actor,
                    audit,
                    `Imported evaluatees: ${createdCount} created, ${updatedCount} updated (HAS_PEER_COLUMN=${hasPeerColumn})`,
                );
            });

            return this.loadPeriodEvaluatees(ds, periodId);
        });
    }

    private async syncAssignmentsForEvaluatees(
        manager: EntityManager,
        period: VOICE_EVALUATION_PERIODS,
        evaluateeIds: number[],
        actor: string | null,
        now: Date,
    ): Promise<void> {
        if (evaluateeIds.length === 0) return;

        const assignmentRepo = manager.getRepository(VOICE_ASSIGNMENTS);
        const [evaluatees, peers, subs, existingAssignments, forms] = await Promise.all([
            manager
                .getRepository(VOICE_PERIOD_EVALUATEES)
                .find({ where: { EVALUATEE_ID: In(evaluateeIds) } }),
            manager.getRepository(VOICE_EVALUATEE_PEERS).find({
                where: { EVALUATEE_ID: In(evaluateeIds) },
                order: { EVALUATEE_PEER_ID: 'ASC' },
            }),
            manager.getRepository(VOICE_EVALUATEE_SUBS).find({
                where: { EVALUATEE_ID: In(evaluateeIds) },
                order: { EVALUATEE_SUB_ID: 'ASC' },
            }),
            assignmentRepo.find({
                where: { PERIOD_ID: period.PERIOD_ID, EVALUATEE_ID: In(evaluateeIds) },
            }),
            manager
                .getRepository(VOICE_EVALUATION_FORMS)
                .find({ where: { EVALUATION_TYPE: period.EVALUATION_TYPE } }),
        ]);

        const formIdByKey = new Map(
            forms.map((f) => [`${f.POSITION_CONFIG_ID}:${f.EVALUATOR_TYPE}`, f.FORM_ID]),
        );
        const activeFormsByEvaluatorType = this.groupBy(
            forms.filter((f) => f.STATUS === 'ACTIVE'),
            (f) => f.EVALUATOR_TYPE,
        );
        const fallbackFormIdByEvaluatorType = new Map<string, number>();
        for (const [evaluatorType, activeForms] of activeFormsByEvaluatorType.entries()) {
            if (activeForms.length === 1) {
                fallbackFormIdByEvaluatorType.set(evaluatorType, activeForms[0].FORM_ID);
            }
        }
        const peersByEvaluatee = this.groupBy(peers, (p) => p.EVALUATEE_ID);
        const subsByEvaluatee = this.groupBy(subs, (s) => s.EVALUATEE_ID);
        const existingByEvaluatee = this.groupBy(existingAssignments, (a) => a.EVALUATEE_ID);

        const toInsert: VOICE_ASSIGNMENTS[] = [];
        const toDeleteIds: number[] = [];

        for (const ev of evaluatees) {
            const existingList = existingByEvaluatee.get(ev.EVALUATEE_ID) ?? [];
            const existingByKey = new Map(
                existingList.map((a) => [`${a.EVALUATOR_TYPE}:${a.EVALUATOR_EMPNO_HASH}`, a]),
            );

            const desiredList = this.buildDesiredAssignments(
                ev,
                peersByEvaluatee.get(ev.EVALUATEE_ID) ?? [],
                subsByEvaluatee.get(ev.EVALUATEE_ID) ?? [],
            );
            const desiredKeys = new Set<string>();

            for (const item of desiredList) {
                const key = `${item.evaluatorType}:${item.evaluatorEmpnoHash}`;
                desiredKeys.add(key);

                const exactFormId =
                    ev.POSITION_CONFIG_ID !== null && ev.POSITION_CONFIG_ID !== undefined
                        ? (formIdByKey.get(`${ev.POSITION_CONFIG_ID}:${item.evaluatorType}`) ??
                          null)
                        : null;
                const formId =
                    exactFormId ?? fallbackFormIdByEvaluatorType.get(item.evaluatorType) ?? null;
                const allowAdminEditing = item.channel === 'PAPER' ? 1 : 0;
                const existing = existingByKey.get(key);

                if (existing) {
                    const needsUpdate =
                        (existing.FORM_ID ?? null) !== formId ||
                        existing.EVALUATION_CHANNEL !== item.channel ||
                        Number(existing.ALLOW_ADMIN_EDITING) !== allowAdminEditing ||
                        (!existing.ANONYMOUS_CODE && item.anonymousCode);

                    if (needsUpdate) {
                        await assignmentRepo.update(
                            { ASSIGNMENT_ID: existing.ASSIGNMENT_ID },
                            {
                                FORM_ID: formId,
                                EVALUATION_CHANNEL: item.channel,
                                ALLOW_ADMIN_EDITING: allowAdminEditing,
                                ANONYMOUS_CODE: existing.ANONYMOUS_CODE || item.anonymousCode,
                                UPDATED_BY: actor ?? existing.UPDATED_BY,
                                UPDATED_AT: now,
                            },
                        );
                    }
                } else {
                    toInsert.push(
                        assignmentRepo.create({
                            PERIOD_ID: period.PERIOD_ID,
                            EVALUATEE_ID: ev.EVALUATEE_ID,
                            FORM_ID: formId,
                            EVALUATION_TYPE: period.EVALUATION_TYPE,
                            EVALUATOR_TYPE: item.evaluatorType,
                            EVALUATOR_EMPNO_HASH: item.evaluatorEmpnoHash,
                            EVALUATOR_EMPNO_ENC: item.evaluatorEmpnoEnc,
                            TARGET_EMPNO_HASH: ev.EMPNO_HASH,
                            TARGET_EMPNO_ENC: ev.EMPNO_ENC,
                            ANONYMOUS_CODE: item.anonymousCode,
                            EVALUATION_CHANNEL: item.channel,
                            ALLOW_ADMIN_EDITING: allowAdminEditing,
                            STATUS: 'PENDING',
                            SUBMITTED_VIA: item.channel === 'PAPER' ? 'PAPER_ADMIN' : 'ONLINE',
                            ENTERED_BY_ADMIN_EMPNO: null,
                            ADMIN_NOTE: null,
                            OVERALL_STRENGTH_ENC: null,
                            OVERALL_IMPROVEMENT_ENC: null,
                            SUBMITTED_AT: null,
                            CREATED_BY: actor,
                            CREATED_AT: now,
                            UPDATED_BY: actor,
                            UPDATED_AT: now,
                        }),
                    );
                }
            }

            for (const existing of existingList) {
                const key = `${existing.EVALUATOR_TYPE}:${existing.EVALUATOR_EMPNO_HASH}`;
                if (!desiredKeys.has(key) && existing.STATUS === 'PENDING') {
                    toDeleteIds.push(existing.ASSIGNMENT_ID);
                }
            }
        }

        if (toDeleteIds.length > 0) {
            await assignmentRepo.delete({ ASSIGNMENT_ID: In(toDeleteIds) });
        }
        if (toInsert.length > 0) {
            await assignmentRepo.save(toInsert);
        }
    }

    private buildDesiredAssignments(
        ev: VOICE_PERIOD_EVALUATEES,
        peers: VOICE_EVALUATEE_PEERS[],
        subs: VOICE_EVALUATEE_SUBS[],
    ) {
        const desired: Array<{
            evaluatorType: string;
            evaluatorEmpnoHash: string;
            evaluatorEmpnoEnc: string;
            channel: string;
            anonymousCode: string | null;
        }> = [];

        if (Number(ev.IS_INCLUDED) !== 1) return desired;

        if (Number(ev.SELF_ENABLED ?? 1) === 1) {
            desired.push({
                evaluatorType: 'SELF',
                evaluatorEmpnoHash: ev.EMPNO_HASH,
                evaluatorEmpnoEnc: ev.EMPNO_ENC,
                channel: ev.SELF_CHANNEL || 'ONLINE',
                anonymousCode: null,
            });
        }
        if (ev.MANAGER_EMPNO_HASH && ev.MANAGER_EMPNO_ENC) {
            desired.push({
                evaluatorType: 'MANAGER',
                evaluatorEmpnoHash: ev.MANAGER_EMPNO_HASH,
                evaluatorEmpnoEnc: ev.MANAGER_EMPNO_ENC,
                channel: ev.MANAGER_CHANNEL || 'ONLINE',
                anonymousCode: null,
            });
        }
        for (const peer of peers) {
            desired.push({
                evaluatorType: 'PEER',
                evaluatorEmpnoHash: peer.PEER_EMPNO_HASH,
                evaluatorEmpnoEnc: peer.PEER_EMPNO_ENC,
                channel: peer.EVALUATION_CHANNEL || 'ONLINE',
                anonymousCode: peer.ANONYMOUS_CODE ?? null,
            });
        }
        if (Number(ev.SUBORDINATE_ENABLED) === 1) {
            for (const sub of subs) {
                desired.push({
                    evaluatorType: 'SUBORDINATE',
                    evaluatorEmpnoHash: sub.SUB_EMPNO_HASH,
                    evaluatorEmpnoEnc: sub.SUB_EMPNO_ENC,
                    channel: sub.EVALUATION_CHANNEL || ev.SUBORDINATE_CHANNEL || 'ONLINE',
                    anonymousCode: sub.ANONYMOUS_CODE ?? null,
                });
            }
        }
        return desired;
    }

    private async loadPositionConfigIdByCode(manager: EntityManager): Promise<Map<string, number>> {
        const configs = await manager.getRepository(VOICE_POSITION_CONFIGS).find({
            where: { IS_ACTIVE: 1 },
        });
        const map = new Map<string, number>();
        for (const cfg of configs) {
            const code = String(cfg.POSITION_CODE ?? '')
                .trim()
                .toUpperCase();
            if (code && !map.has(code)) {
                map.set(code, Number(cfg.POSITION_CONFIG_ID));
            }
        }
        return map;
    }

    private enrichWithEmployeeInfo<T extends EvaluateeFieldsDto>(
        dto: T,
        employee?: VoiceEmployeeInfo,
    ): T {
        if (!employee) return dto;
        return {
            ...dto,
            SNAPSHOT_EMP_NAME: dto.SNAPSHOT_EMP_NAME ?? employee.name ?? undefined,
            SNAPSHOT_POS_CODE: dto.SNAPSHOT_POS_CODE ?? employee.posCode ?? undefined,
            SNAPSHOT_POS_NAME: dto.SNAPSHOT_POS_NAME ?? employee.posName ?? undefined,
            SNAPSHOT_DIV_CODE: dto.SNAPSHOT_DIV_CODE ?? employee.divCode ?? undefined,
            SNAPSHOT_DIV_NAME: dto.SNAPSHOT_DIV_NAME ?? employee.divName ?? undefined,
            SNAPSHOT_DEPT_CODE: dto.SNAPSHOT_DEPT_CODE ?? employee.deptCode ?? undefined,
            SNAPSHOT_DEPT_NAME: dto.SNAPSHOT_DEPT_NAME ?? employee.deptName ?? undefined,
            SNAPSHOT_SEC_CODE: dto.SNAPSHOT_SEC_CODE ?? employee.secCode ?? undefined,
            SNAPSHOT_SEC_NAME: dto.SNAPSHOT_SEC_NAME ?? employee.secName ?? undefined,
        };
    }

    private resolvePositionConfigId(
        explicitId: number | null | undefined,
        posCode: string | null | undefined,
        posConfigByCode: Map<string, number>,
    ): number | null {
        if (explicitId !== null && explicitId !== undefined) {
            return Number(explicitId);
        }
        const code = String(posCode ?? '')
            .trim()
            .toUpperCase();
        if (!code) return null;
        return posConfigByCode.get(code) ?? null;
    }

    private buildCreateEvaluateePayload(
        periodId: number,
        empno: string,
        empnoHash: string,
        dto: EvaluateeFieldsDto,
        actor: string | null,
        now: Date,
        posConfigByCode: Map<string, number>,
    ) {
        const { totalKnown, subEnabled } = this.resolveSubordinateState(dto);
        const managerEmpno = dto.MANAGER_EMPNO ? normalizeEmpno(dto.MANAGER_EMPNO) : null;
        const snapshots = Object.fromEntries(
            SNAPSHOT_PLAIN_FIELDS.map((field) => [field, dto[field] ?? null]),
        ) as Record<(typeof SNAPSHOT_PLAIN_FIELDS)[number], string | null>;

        return {
            PERIOD_ID: periodId,
            EMPNO_HASH: empnoHash,
            EMPNO_ENC: encryptVoiceValue(empno),
            POSITION_CONFIG_ID: this.resolvePositionConfigId(
                dto.POSITION_CONFIG_ID,
                dto.SNAPSHOT_POS_CODE,
                posConfigByCode,
            ),
            SNAPSHOT_EMP_NAME_ENC: dto.SNAPSHOT_EMP_NAME
                ? encryptVoiceValue(dto.SNAPSHOT_EMP_NAME.trim())
                : null,
            ...snapshots,
            IS_INCLUDED: dto.IS_INCLUDED !== undefined ? (dto.IS_INCLUDED ? 1 : 0) : 1,
            SELF_ENABLED: dto.SELF_ENABLED !== undefined ? (dto.SELF_ENABLED ? 1 : 0) : 1,
            SELF_CHANNEL:
                this.validateOptionalChannel(dto.SELF_CHANNEL, 'SELF_CHANNEL') ?? 'ONLINE',
            MANAGER_EMPNO_HASH: managerEmpno ? hashVoiceValue(managerEmpno) : null,
            MANAGER_EMPNO_ENC: managerEmpno ? encryptVoiceValue(managerEmpno) : null,
            MANAGER_CHANNEL:
                this.validateOptionalChannel(dto.MANAGER_CHANNEL, 'MANAGER_CHANNEL') ?? 'ONLINE',
            SUBORDINATE_ENABLED: subEnabled,
            SUBORDINATE_CHANNEL:
                this.validateOptionalChannel(dto.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL') ??
                'ONLINE',
            SUBORDINATE_PERCENT: dto.SUBORDINATE_PERCENT ?? 100,
            SUBORDINATE_MIN_COUNT: dto.SUBORDINATE_MIN_COUNT ?? 0,
            SUBORDINATE_TOTAL_KNOWN: totalKnown,
            CREATED_BY: actor,
            CREATED_AT: now,
            UPDATED_BY: actor,
            UPDATED_AT: now,
        };
    }

    private buildUpdateEvaluateePayload(
        existing: VOICE_PERIOD_EVALUATEES,
        dto: EvaluateeFieldsDto,
        actor: string | null,
        now: Date,
        preserveChannels: boolean,
        posConfigByCode: Map<string, number>,
    ): Partial<VOICE_PERIOD_EVALUATEES> {
        const { totalKnown, subEnabled } = this.resolveSubordinateState(dto, existing);
        const managerProvided = dto.MANAGER_EMPNO !== undefined;
        const managerEmpno =
            managerProvided && dto.MANAGER_EMPNO ? normalizeEmpno(dto.MANAGER_EMPNO) : null;
        const snapshots = Object.fromEntries(
            SNAPSHOT_PLAIN_FIELDS.map((field) => [
                field,
                dto[field] !== undefined ? dto[field] : existing[field],
            ]),
        ) as Record<(typeof SNAPSHOT_PLAIN_FIELDS)[number], string | null>;

        const resolvedPosConfigId =
            dto.POSITION_CONFIG_ID !== undefined && dto.POSITION_CONFIG_ID !== null
                ? Number(dto.POSITION_CONFIG_ID)
                : existing.POSITION_CONFIG_ID !== null && existing.POSITION_CONFIG_ID !== undefined
                  ? existing.POSITION_CONFIG_ID
                  : this.resolvePositionConfigId(
                        null,
                        dto.SNAPSHOT_POS_CODE ?? existing.SNAPSHOT_POS_CODE,
                        posConfigByCode,
                    );

        const payload: Partial<VOICE_PERIOD_EVALUATEES> = {
            POSITION_CONFIG_ID: resolvedPosConfigId,
            SNAPSHOT_EMP_NAME_ENC:
                dto.SNAPSHOT_EMP_NAME !== undefined
                    ? dto.SNAPSHOT_EMP_NAME
                        ? encryptVoiceValue(dto.SNAPSHOT_EMP_NAME.trim())
                        : null
                    : existing.SNAPSHOT_EMP_NAME_ENC,
            ...snapshots,
            IS_INCLUDED:
                dto.IS_INCLUDED !== undefined ? (dto.IS_INCLUDED ? 1 : 0) : existing.IS_INCLUDED,
            SELF_ENABLED:
                dto.SELF_ENABLED !== undefined
                    ? dto.SELF_ENABLED
                        ? 1
                        : 0
                    : (existing.SELF_ENABLED ?? 1),
            MANAGER_EMPNO_HASH: managerProvided
                ? managerEmpno
                    ? hashVoiceValue(managerEmpno)
                    : null
                : existing.MANAGER_EMPNO_HASH,
            MANAGER_EMPNO_ENC: managerProvided
                ? managerEmpno
                    ? encryptVoiceValue(managerEmpno)
                    : null
                : existing.MANAGER_EMPNO_ENC,
            SUBORDINATE_ENABLED: subEnabled,
            SUBORDINATE_PERCENT: dto.SUBORDINATE_PERCENT ?? existing.SUBORDINATE_PERCENT,
            SUBORDINATE_MIN_COUNT: dto.SUBORDINATE_MIN_COUNT ?? existing.SUBORDINATE_MIN_COUNT,
            SUBORDINATE_TOTAL_KNOWN: totalKnown,
            UPDATED_BY: actor ?? existing.UPDATED_BY,
            UPDATED_AT: now,
        };

        if (!preserveChannels) {
            payload.SELF_CHANNEL =
                this.validateOptionalChannel(dto.SELF_CHANNEL, 'SELF_CHANNEL') ??
                existing.SELF_CHANNEL;
            payload.MANAGER_CHANNEL =
                this.validateOptionalChannel(dto.MANAGER_CHANNEL, 'MANAGER_CHANNEL') ??
                existing.MANAGER_CHANNEL;
            payload.SUBORDINATE_CHANNEL =
                this.validateOptionalChannel(dto.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL') ??
                existing.SUBORDINATE_CHANNEL;
        }

        return payload;
    }

    private resolveSubordinateState(
        dto: EvaluateeFieldsDto,
        existing?: VOICE_PERIOD_EVALUATEES,
    ): { totalKnown: number; subEnabled: number } {
        const totalKnown =
            dto.SUBORDINATE_TOTAL_KNOWN !== undefined && dto.SUBORDINATE_TOTAL_KNOWN !== null
                ? Math.max(0, Number(dto.SUBORDINATE_TOTAL_KNOWN))
                : (existing?.SUBORDINATE_TOTAL_KNOWN ?? 0);
        const requestedSubEnabled =
            dto.SUBORDINATE_ENABLED !== undefined
                ? dto.SUBORDINATE_ENABLED
                    ? 1
                    : 0
                : (existing?.SUBORDINATE_ENABLED ?? 1);
        return { totalKnown, subEnabled: totalKnown === 0 ? 0 : requestedSubEnabled };
    }

    private async savePeers(
        peerRepo: Repository<VOICE_EVALUATEE_PEERS>,
        evaluateeId: number,
        peers: Array<{ empno: string; channel: EvaluationChannel }>,
        actor: string | null,
        now: Date,
        existingChannelByHash?: Map<string, string>,
    ): Promise<void> {
        if (peers.length === 0) return;
        const entities = peers.map((peer) => {
            const peerHash = hashVoiceValue(peer.empno);
            const channel = existingChannelByHash?.get(peerHash) ?? peer.channel ?? 'ONLINE';
            return peerRepo.create({
                EVALUATEE_ID: evaluateeId,
                PEER_EMPNO_HASH: peerHash,
                PEER_EMPNO_ENC: encryptVoiceValue(peer.empno),
                EVALUATION_CHANNEL: channel,
                ANONYMOUS_CODE: null,
                CREATED_BY: actor,
                CREATED_AT: now,
                UPDATED_BY: actor,
                UPDATED_AT: now,
            });
        });
        await peerRepo.save(entities);
    }

    private async saveSampledSubordinates(
        subRepo: Repository<VOICE_EVALUATEE_SUBS>,
        evaluateeId: number,
        subEmpnos: string[],
        channel: string,
        actor: string | null,
        now: Date,
    ): Promise<void> {
        if (subEmpnos.length === 0) return;
        const entities = subEmpnos.map((subEmpno) =>
            subRepo.create({
                EVALUATEE_ID: evaluateeId,
                SUB_EMPNO_HASH: hashVoiceValue(subEmpno),
                SUB_EMPNO_ENC: encryptVoiceValue(subEmpno),
                EVALUATION_CHANNEL: channel || 'ONLINE',
                ANONYMOUS_CODE: null,
                SAMPLED_AT: now,
                CREATED_BY: actor,
                CREATED_AT: now,
                UPDATED_BY: actor,
                UPDATED_AT: now,
            }),
        );
        await subRepo.save(entities);
    }

    private async withVoiceConnection<T>(
        credentials: string,
        fn: (ds: DataSource) => Promise<T>,
    ): Promise<T> {
        return this.dbService.withConnection(
            credentials,
            ({ hrAdminDataSource }) => fn(hrAdminDataSource),
            VOICE_EVALUATEE_ENTITIES,
        );
    }

    private async ensurePeriodExists(
        ds: DataSource,
        periodId: number,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const period = await ds.getRepository(VOICE_EVALUATION_PERIODS).findOne({
            where: { PERIOD_ID: periodId },
        });
        if (!period) {
            throw new NotFoundException(`Evaluation period ${periodId} not found`);
        }
        return period;
    }

    private async loadPeriodEvaluatees(
        ds: DataSource,
        periodId: number,
        manager?: EntityManager,
    ): Promise<EvaluateeResponse[]> {
        const source = manager ?? ds;
        const evaluatees = await source.getRepository(VOICE_PERIOD_EVALUATEES).find({
            where: { PERIOD_ID: periodId },
            order: { EVALUATEE_ID: 'ASC' },
        });
        if (evaluatees.length === 0) return [];

        const ids = evaluatees.map((e) => e.EVALUATEE_ID);
        const [peers, subs] = await Promise.all([
            source.getRepository(VOICE_EVALUATEE_PEERS).find({
                where: { EVALUATEE_ID: In(ids) },
                order: { EVALUATEE_PEER_ID: 'ASC' },
            }),
            source.getRepository(VOICE_EVALUATEE_SUBS).find({
                where: { EVALUATEE_ID: In(ids) },
                order: { EVALUATEE_SUB_ID: 'ASC' },
            }),
        ]);

        const peersByEvaluateeId = this.groupBy(peers, (p) => p.EVALUATEE_ID);
        const subsByEvaluateeId = this.groupBy(subs, (s) => s.EVALUATEE_ID);

        return evaluatees.map((row) =>
            this.formatEvaluateeResponse(
                row,
                peersByEvaluateeId.get(row.EVALUATEE_ID) ?? [],
                subsByEvaluateeId.get(row.EVALUATEE_ID) ?? [],
            ),
        );
    }

    private async loadSingleEvaluatee(
        ds: DataSource,
        evaluateeId: number,
    ): Promise<EvaluateeResponse> {
        const row = await ds
            .getRepository(VOICE_PERIOD_EVALUATEES)
            .findOneBy({ EVALUATEE_ID: evaluateeId });
        if (!row) {
            throw new NotFoundException(`ไม่พบผู้ถูกประเมิน EVALUATEE_ID=${evaluateeId}`);
        }
        const [peers, subs] = await Promise.all([
            ds.getRepository(VOICE_EVALUATEE_PEERS).find({
                where: { EVALUATEE_ID: evaluateeId },
                order: { EVALUATEE_PEER_ID: 'ASC' },
            }),
            ds.getRepository(VOICE_EVALUATEE_SUBS).find({
                where: { EVALUATEE_ID: evaluateeId },
                order: { EVALUATEE_SUB_ID: 'ASC' },
            }),
        ]);
        return this.formatEvaluateeResponse(row, peers, subs);
    }

    private formatEvaluateeResponse(
        row: VOICE_PERIOD_EVALUATEES,
        peers: VOICE_EVALUATEE_PEERS[],
        subs: VOICE_EVALUATEE_SUBS[] = [],
    ): EvaluateeResponse {
        const peerResponses: EvaluateePeerResponse[] = peers.map((peer) => ({
            ...peer,
            PEER_EMPNO: decryptVoiceValue(peer.PEER_EMPNO_ENC),
        }));

        const peerEmpnos: string[] = [];
        const peerAllowMap: Record<string, boolean> = {};
        for (const peer of peerResponses) {
            if (peer.PEER_EMPNO) {
                peerEmpnos.push(peer.PEER_EMPNO);
                peerAllowMap[peer.PEER_EMPNO] = peer.EVALUATION_CHANNEL === 'PAPER';
            }
        }

        const sampledSubEmpnos = subs
            .map((sub) => decryptVoiceValue(sub.SUB_EMPNO_ENC))
            .filter((empno): empno is string => Boolean(empno));

        return {
            ...row,
            EMPNO: decryptVoiceValue(row.EMPNO_ENC),
            SNAPSHOT_EMP_NAME: decryptVoiceValue(row.SNAPSHOT_EMP_NAME_ENC),
            MANAGER_EMPNO: decryptVoiceValue(row.MANAGER_EMPNO_ENC),
            PEERS: peerResponses,
            PEER_EMPNOS: peerEmpnos,
            SAMPLED_SUBORDINATE_EMPNOS: sampledSubEmpnos,
            ALLOW_ADMIN_EDITING_MAP: {
                SELF: row.SELF_CHANNEL === 'PAPER',
                MANAGER: row.MANAGER_CHANNEL === 'PAPER',
                PEERS: peerAllowMap,
                SUBORDINATE: row.SUBORDINATE_CHANNEL === 'PAPER',
            },
        };
    }

    private logAudit(
        manager: EntityManager,
        actionType: string,
        periodId: number,
        actor: string | null,
        audit: VoiceAuditContext | undefined,
        detailNote: string,
        extra?: { TARGET_RECORD_ID?: number; TARGET_EMPNO_HASH?: string },
    ) {
        return writeVoiceAuditLog(manager, {
            ACTOR_EMPNO: actor || 'SYSTEM',
            ACTOR_ROLE: audit?.role || 'HR_ADMIN',
            ACTION_TYPE: actionType,
            TARGET_TABLE: 'VOICE_PERIOD_EVALUATEES',
            PERIOD_ID: periodId,
            IP_ADDRESS: audit?.ipAddress ?? null,
            USER_AGENT: audit?.userAgent ?? null,
            DETAIL_NOTE: detailNote,
            ...extra,
        });
    }

    private groupBy<T, K>(items: T[], getKey: (item: T) => K): Map<K, T[]> {
        const map = new Map<K, T[]>();
        for (const item of items) {
            const key = getKey(item);
            const list = map.get(key) ?? [];
            list.push(item);
            map.set(key, list);
        }
        return map;
    }

    private validateEvaluateeItem(item: AddEvaluateeItemDto, validatePeers: boolean): void {
        this.validateEmpnoRequired(item?.EMPNO, 'EMPNO');
        this.validateSubordinateRules(item.SUBORDINATE_PERCENT, item.SUBORDINATE_MIN_COUNT);
        this.validateChannelsForDto(item, validatePeers);
    }

    private validateChannelsForDto(
        dto: EvaluateeFieldsDto & { PEER_CHANNELS?: Record<string, string> },
        validatePeers: boolean,
    ): void {
        this.validateOptionalChannel(dto.SELF_CHANNEL, 'SELF_CHANNEL');
        this.validateOptionalChannel(dto.MANAGER_CHANNEL, 'MANAGER_CHANNEL');
        this.validateOptionalChannel(dto.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL');
        if (validatePeers) {
            if (dto.PEER_CHANNELS) {
                for (const [peerKey, ch] of Object.entries(dto.PEER_CHANNELS)) {
                    this.validateChannel(ch, `PEER_CHANNELS.${peerKey}`);
                }
            }
            for (const p of dto.PEERS ?? []) {
                this.validateOptionalChannel(p.EVALUATION_CHANNEL, 'PEERS.EVALUATION_CHANNEL');
            }
        }
    }

    private validateAndNormalizeEmpnos(empnos?: string[]): string[] {
        if (!Array.isArray(empnos) || empnos.length === 0) {
            throw new UnprocessableEntityException('EMPNOS must be a non-empty array');
        }
        const normalized = Array.from(
            new Set(empnos.map((e) => normalizeEmpno(e)).filter((e) => e.length > 0)),
        );
        if (normalized.length === 0) {
            throw new UnprocessableEntityException('EMPNOS must contain at least one valid empno');
        }
        return normalized;
    }

    private validateEmpnoRequired(value: string | undefined | null, fieldName: string): string {
        const normalized = normalizeEmpno(value ?? '');
        if (!normalized) {
            throw new UnprocessableEntityException(`${fieldName} is required`);
        }
        return normalized;
    }

    private validateOptionalChannel(
        value: string | undefined,
        fieldName: string,
    ): EvaluationChannel | undefined {
        return value !== undefined ? this.validateChannel(value, fieldName) : undefined;
    }

    private validateChannel(value: string, fieldName: string): EvaluationChannel {
        const normalized = String(value ?? '')
            .trim()
            .toUpperCase();
        if (!VALID_CHANNELS.includes(normalized as EvaluationChannel)) {
            throw new UnprocessableEntityException(`${fieldName} must be ONLINE or PAPER`);
        }
        return normalized as EvaluationChannel;
    }

    private validateSubordinateRules(percent?: number, minCount?: number): void {
        if (
            percent !== undefined &&
            (typeof percent !== 'number' || Number.isNaN(percent) || percent < 0 || percent > 100)
        ) {
            throw new UnprocessableEntityException('SUBORDINATE_PERCENT must be between 0 and 100');
        }
        if (
            minCount !== undefined &&
            (typeof minCount !== 'number' ||
                Number.isNaN(minCount) ||
                !Number.isInteger(minCount) ||
                minCount < 0)
        ) {
            throw new UnprocessableEntityException('SUBORDINATE_MIN_COUNT must be an integer >= 0');
        }
    }

    private normalizePeerInputs(
        selfEmpno: string,
        peerEmpnos?: string[],
        peers?: PeerInputDto[],
        peerChannels?: Record<string, string>,
    ): Array<{ empno: string; channel: EvaluationChannel }> {
        const selfNormalized = normalizeEmpno(selfEmpno);
        const channelMap = new Map<string, EvaluationChannel>();

        if (peerChannels) {
            for (const [k, v] of Object.entries(peerChannels)) {
                const key = normalizeEmpno(k);
                if (key) {
                    channelMap.set(key, this.validateChannel(v, `PEER_CHANNELS.${k}`));
                }
            }
        }

        const result: Array<{ empno: string; channel: EvaluationChannel }> = [];
        const seen = new Set<string>();

        for (const p of peers ?? []) {
            const empno = normalizeEmpno(p?.PEER_EMPNO ?? '');
            if (!empno || empno === selfNormalized || seen.has(empno)) continue;
            seen.add(empno);
            result.push({
                empno,
                channel:
                    this.validateOptionalChannel(
                        p.EVALUATION_CHANNEL,
                        'PEERS.EVALUATION_CHANNEL',
                    ) ??
                    channelMap.get(empno) ??
                    'ONLINE',
            });
        }

        for (const raw of peerEmpnos ?? []) {
            const empno = normalizeEmpno(raw ?? '');
            if (!empno || empno === selfNormalized || seen.has(empno)) continue;
            seen.add(empno);
            result.push({ empno, channel: channelMap.get(empno) ?? 'ONLINE' });
        }

        return result;
    }

    private normalizeSubordinateInputs(selfEmpno: string, subEmpnos?: string[]): string[] {
        const selfNormalized = normalizeEmpno(selfEmpno);
        const seen = new Set<string>();
        const result: string[] = [];

        for (const raw of subEmpnos ?? []) {
            const empno = normalizeEmpno(raw ?? '');
            if (!empno || empno === selfNormalized || seen.has(empno)) continue;
            seen.add(empno);
            result.push(empno);
        }
        return result;
    }
}
