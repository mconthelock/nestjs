import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';

import { VOICE_ASSIGNMENTS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENTS.entity';
import { VOICE_AUDIT_LOGS } from 'src/common/Entities/hradmin/table/VOICE_AUDIT_LOGS.entity';
import { VOICE_EVALUATEE_PEERS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATEE_PEERS.entity';
import { VOICE_EVALUATEE_SUBS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATEE_SUBS.entity';
import { VOICE_EVALUATION_FORMS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_FORMS.entity';
import { VOICE_EVALUATION_PERIODS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_PERIODS.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';
import { VOICE_POSITION_CONFIGS } from 'src/common/Entities/hradmin/table/VOICE_POSITION_CONFIGS.entity';
import { VoiceConnectionService } from '../shared/voice-connection.service';

import {
    resolveVoiceActor,
    VoiceAuditContext,
    writeVoiceAuditLog,
} from '../shared/voice-audit.util';
import {
    decryptVoiceValue,
    encryptVoiceValue,
    hashVoiceValue,
    normalizeEmpno,
} from '../shared/voice-crypto.util';
import {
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
    constructor(private readonly voiceConnection: VoiceConnectionService) {}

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

        for (const item of dto.ITEMS) {
            this.validateEmpnoRequired(item?.EMPNO, 'EMPNO');
            this.validateSubordinateRules(item.SUBORDINATE_PERCENT, item.SUBORDINATE_MIN_COUNT);
            if (item.SELF_CHANNEL !== undefined) {
                this.validateChannel(item.SELF_CHANNEL, 'SELF_CHANNEL');
            }
            if (item.MANAGER_CHANNEL !== undefined) {
                this.validateChannel(item.MANAGER_CHANNEL, 'MANAGER_CHANNEL');
            }
            if (item.SUBORDINATE_CHANNEL !== undefined) {
                this.validateChannel(item.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL');
            }
            if (item.PEERS) {
                for (const p of item.PEERS) {
                    if (p.EVALUATION_CHANNEL !== undefined) {
                        this.validateChannel(p.EVALUATION_CHANNEL, 'PEERS.EVALUATION_CHANNEL');
                    }
                }
            }
        }

        const actor = resolveVoiceActor(dto.CREATED_BY, dto.UPDATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);

                const existingRows = await evalRepo.find({
                    where: { PERIOD_ID: periodId },
                });
                const existingHashes = new Set(existingRows.map((row) => row.EMPNO_HASH));

                const insertedIds: number[] = [];
                let insertedCount = 0;

                for (const item of dto.ITEMS) {
                    const empno = normalizeEmpno(item.EMPNO);
                    const empnoHash = hashVoiceValue(empno);

                    if (existingHashes.has(empnoHash)) {
                        continue;
                    }
                    existingHashes.add(empnoHash);

                    const totalKnown =
                        item.SUBORDINATE_TOTAL_KNOWN !== undefined &&
                        item.SUBORDINATE_TOTAL_KNOWN !== null
                            ? Math.max(0, Number(item.SUBORDINATE_TOTAL_KNOWN))
                            : 0;
                    const subEnabled =
                        totalKnown === 0
                            ? 0
                            : item.SUBORDINATE_ENABLED !== undefined
                              ? item.SUBORDINATE_ENABLED
                                  ? 1
                                  : 0
                              : 1;

                    const managerEmpno = item.MANAGER_EMPNO
                        ? normalizeEmpno(item.MANAGER_EMPNO)
                        : null;

                    const entity = evalRepo.create({
                        PERIOD_ID: periodId,
                        EMPNO_HASH: empnoHash,
                        EMPNO_ENC: encryptVoiceValue(empno),
                        POSITION_CONFIG_ID: item.POSITION_CONFIG_ID ?? null,
                        SNAPSHOT_EMP_NAME_ENC: item.SNAPSHOT_EMP_NAME
                            ? encryptVoiceValue(item.SNAPSHOT_EMP_NAME.trim())
                            : null,
                        SNAPSHOT_POS_CODE: item.SNAPSHOT_POS_CODE ?? null,
                        SNAPSHOT_POS_NAME: item.SNAPSHOT_POS_NAME ?? null,
                        SNAPSHOT_DIV_CODE: item.SNAPSHOT_DIV_CODE ?? null,
                        SNAPSHOT_DIV_NAME: item.SNAPSHOT_DIV_NAME ?? null,
                        SNAPSHOT_DEPT_CODE: item.SNAPSHOT_DEPT_CODE ?? null,
                        SNAPSHOT_DEPT_NAME: item.SNAPSHOT_DEPT_NAME ?? null,
                        SNAPSHOT_SEC_CODE: item.SNAPSHOT_SEC_CODE ?? null,
                        SNAPSHOT_SEC_NAME: item.SNAPSHOT_SEC_NAME ?? null,
                        IS_INCLUDED:
                            item.IS_INCLUDED !== undefined ? (item.IS_INCLUDED ? 1 : 0) : 1,
                        SELF_CHANNEL: item.SELF_CHANNEL
                            ? this.validateChannel(item.SELF_CHANNEL, 'SELF_CHANNEL')
                            : 'ONLINE',
                        MANAGER_EMPNO_HASH: managerEmpno ? hashVoiceValue(managerEmpno) : null,
                        MANAGER_EMPNO_ENC: managerEmpno ? encryptVoiceValue(managerEmpno) : null,
                        MANAGER_CHANNEL: item.MANAGER_CHANNEL
                            ? this.validateChannel(item.MANAGER_CHANNEL, 'MANAGER_CHANNEL')
                            : 'ONLINE',
                        SUBORDINATE_ENABLED: subEnabled,
                        SUBORDINATE_CHANNEL: item.SUBORDINATE_CHANNEL
                            ? this.validateChannel(item.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL')
                            : 'ONLINE',
                        SUBORDINATE_PERCENT: item.SUBORDINATE_PERCENT ?? 100,
                        SUBORDINATE_MIN_COUNT: item.SUBORDINATE_MIN_COUNT ?? 0,
                        SUBORDINATE_TOTAL_KNOWN: totalKnown,
                        CREATED_BY: actor,
                        CREATED_AT: now,
                        UPDATED_BY: actor,
                        UPDATED_AT: now,
                    });

                    const saved = await evalRepo.save(entity);
                    insertedIds.push(saved.EVALUATEE_ID);
                    insertedCount++;

                    const peers = this.normalizePeerInputs(empno, item.PEER_EMPNOS, item.PEERS);
                    if (peers.length > 0) {
                        const peerEntities = peers.map((peer) =>
                            peerRepo.create({
                                EVALUATEE_ID: saved.EVALUATEE_ID,
                                PEER_EMPNO_HASH: hashVoiceValue(peer.empno),
                                PEER_EMPNO_ENC: encryptVoiceValue(peer.empno),
                                EVALUATION_CHANNEL: peer.channel,
                                ANONYMOUS_CODE: null,
                                CREATED_BY: actor,
                                CREATED_AT: now,
                                UPDATED_BY: actor,
                                UPDATED_AT: now,
                            }),
                        );
                        await peerRepo.save(peerEntities);
                    }
                }

                await this.syncAssignmentsForEvaluatees(
                    manager,
                    period,
                    insertedIds,
                    actor,
                    now,
                );

                await writeVoiceAuditLog(manager, {
                    ACTOR_EMPNO: actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'ADD_EVALUATEES',
                    TARGET_TABLE: 'VOICE_PERIOD_EVALUATEES',
                    PERIOD_ID: periodId,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Added ${insertedCount} evaluatee(s) out of ${dto.ITEMS.length} requested`,
                });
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

        const selfChannel =
            dto.SELF_CHANNEL !== undefined
                ? this.validateChannel(dto.SELF_CHANNEL, 'SELF_CHANNEL')
                : undefined;
        const managerChannel =
            dto.MANAGER_CHANNEL !== undefined
                ? this.validateChannel(dto.MANAGER_CHANNEL, 'MANAGER_CHANNEL')
                : undefined;
        const subordinateChannel =
            dto.SUBORDINATE_CHANNEL !== undefined
                ? this.validateChannel(dto.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL')
                : undefined;

        if (dto.PEER_CHANNELS) {
            for (const [peerKey, ch] of Object.entries(dto.PEER_CHANNELS)) {
                this.validateChannel(ch, `PEER_CHANNELS.${peerKey}`);
            }
        }
        if (dto.PEERS) {
            for (const p of dto.PEERS) {
                if (p.EVALUATION_CHANNEL !== undefined) {
                    this.validateChannel(p.EVALUATION_CHANNEL, 'PEERS.EVALUATION_CHANNEL');
                }
            }
        }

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

                const totalKnown =
                    dto.SUBORDINATE_TOTAL_KNOWN !== undefined &&
                    dto.SUBORDINATE_TOTAL_KNOWN !== null
                        ? Math.max(0, Number(dto.SUBORDINATE_TOTAL_KNOWN))
                        : (existing?.SUBORDINATE_TOTAL_KNOWN ?? 0);

                const requestedSubEnabled =
                    dto.SUBORDINATE_ENABLED !== undefined
                        ? dto.SUBORDINATE_ENABLED
                            ? 1
                            : 0
                        : (existing?.SUBORDINATE_ENABLED ?? 1);
                const subEnabled = totalKnown === 0 ? 0 : requestedSubEnabled;

                const managerEmpnoProvided = dto.MANAGER_EMPNO !== undefined;
                const normalizedManagerEmpno = managerEmpnoProvided
                    ? dto.MANAGER_EMPNO
                        ? normalizeEmpno(dto.MANAGER_EMPNO)
                        : null
                    : undefined;

                let evaluateeId: number;

                if (existing) {
                    await evalRepo.update(
                        { EVALUATEE_ID: existing.EVALUATEE_ID },
                        {
                            POSITION_CONFIG_ID:
                                dto.POSITION_CONFIG_ID !== undefined
                                    ? dto.POSITION_CONFIG_ID
                                    : existing.POSITION_CONFIG_ID,
                            SNAPSHOT_EMP_NAME_ENC:
                                dto.SNAPSHOT_EMP_NAME !== undefined
                                    ? dto.SNAPSHOT_EMP_NAME
                                        ? encryptVoiceValue(dto.SNAPSHOT_EMP_NAME.trim())
                                        : null
                                    : existing.SNAPSHOT_EMP_NAME_ENC,
                            SNAPSHOT_POS_CODE:
                                dto.SNAPSHOT_POS_CODE !== undefined
                                    ? dto.SNAPSHOT_POS_CODE
                                    : existing.SNAPSHOT_POS_CODE,
                            SNAPSHOT_POS_NAME:
                                dto.SNAPSHOT_POS_NAME !== undefined
                                    ? dto.SNAPSHOT_POS_NAME
                                    : existing.SNAPSHOT_POS_NAME,
                            SNAPSHOT_DIV_CODE:
                                dto.SNAPSHOT_DIV_CODE !== undefined
                                    ? dto.SNAPSHOT_DIV_CODE
                                    : existing.SNAPSHOT_DIV_CODE,
                            SNAPSHOT_DIV_NAME:
                                dto.SNAPSHOT_DIV_NAME !== undefined
                                    ? dto.SNAPSHOT_DIV_NAME
                                    : existing.SNAPSHOT_DIV_NAME,
                            SNAPSHOT_DEPT_CODE:
                                dto.SNAPSHOT_DEPT_CODE !== undefined
                                    ? dto.SNAPSHOT_DEPT_CODE
                                    : existing.SNAPSHOT_DEPT_CODE,
                            SNAPSHOT_DEPT_NAME:
                                dto.SNAPSHOT_DEPT_NAME !== undefined
                                    ? dto.SNAPSHOT_DEPT_NAME
                                    : existing.SNAPSHOT_DEPT_NAME,
                            SNAPSHOT_SEC_CODE:
                                dto.SNAPSHOT_SEC_CODE !== undefined
                                    ? dto.SNAPSHOT_SEC_CODE
                                    : existing.SNAPSHOT_SEC_CODE,
                            SNAPSHOT_SEC_NAME:
                                dto.SNAPSHOT_SEC_NAME !== undefined
                                    ? dto.SNAPSHOT_SEC_NAME
                                    : existing.SNAPSHOT_SEC_NAME,
                            IS_INCLUDED:
                                dto.IS_INCLUDED !== undefined
                                    ? dto.IS_INCLUDED
                                        ? 1
                                        : 0
                                    : existing.IS_INCLUDED,
                            SELF_CHANNEL: selfChannel ?? existing.SELF_CHANNEL,
                            MANAGER_EMPNO_HASH: managerEmpnoProvided
                                ? normalizedManagerEmpno
                                    ? hashVoiceValue(normalizedManagerEmpno)
                                    : null
                                : existing.MANAGER_EMPNO_HASH,
                            MANAGER_EMPNO_ENC: managerEmpnoProvided
                                ? normalizedManagerEmpno
                                    ? encryptVoiceValue(normalizedManagerEmpno)
                                    : null
                                : existing.MANAGER_EMPNO_ENC,
                            MANAGER_CHANNEL: managerChannel ?? existing.MANAGER_CHANNEL,
                            SUBORDINATE_ENABLED: subEnabled,
                            SUBORDINATE_CHANNEL: subordinateChannel ?? existing.SUBORDINATE_CHANNEL,
                            SUBORDINATE_PERCENT:
                                dto.SUBORDINATE_PERCENT ?? existing.SUBORDINATE_PERCENT,
                            SUBORDINATE_MIN_COUNT:
                                dto.SUBORDINATE_MIN_COUNT ?? existing.SUBORDINATE_MIN_COUNT,
                            SUBORDINATE_TOTAL_KNOWN: totalKnown,
                            UPDATED_BY: actor ?? existing.UPDATED_BY,
                            UPDATED_AT: now,
                        },
                    );
                    evaluateeId = existing.EVALUATEE_ID;
                } else {
                    const created = evalRepo.create({
                        PERIOD_ID: periodId,
                        EMPNO_HASH: empnoHash,
                        EMPNO_ENC: encryptVoiceValue(empno),
                        POSITION_CONFIG_ID: dto.POSITION_CONFIG_ID ?? null,
                        SNAPSHOT_EMP_NAME_ENC: dto.SNAPSHOT_EMP_NAME
                            ? encryptVoiceValue(dto.SNAPSHOT_EMP_NAME.trim())
                            : null,
                        SNAPSHOT_POS_CODE: dto.SNAPSHOT_POS_CODE ?? null,
                        SNAPSHOT_POS_NAME: dto.SNAPSHOT_POS_NAME ?? null,
                        SNAPSHOT_DIV_CODE: dto.SNAPSHOT_DIV_CODE ?? null,
                        SNAPSHOT_DIV_NAME: dto.SNAPSHOT_DIV_NAME ?? null,
                        SNAPSHOT_DEPT_CODE: dto.SNAPSHOT_DEPT_CODE ?? null,
                        SNAPSHOT_DEPT_NAME: dto.SNAPSHOT_DEPT_NAME ?? null,
                        SNAPSHOT_SEC_CODE: dto.SNAPSHOT_SEC_CODE ?? null,
                        SNAPSHOT_SEC_NAME: dto.SNAPSHOT_SEC_NAME ?? null,
                        IS_INCLUDED: dto.IS_INCLUDED !== undefined ? (dto.IS_INCLUDED ? 1 : 0) : 1,
                        SELF_CHANNEL: selfChannel ?? 'ONLINE',
                        MANAGER_EMPNO_HASH: normalizedManagerEmpno
                            ? hashVoiceValue(normalizedManagerEmpno)
                            : null,
                        MANAGER_EMPNO_ENC: normalizedManagerEmpno
                            ? encryptVoiceValue(normalizedManagerEmpno)
                            : null,
                        MANAGER_CHANNEL: managerChannel ?? 'ONLINE',
                        SUBORDINATE_ENABLED: subEnabled,
                        SUBORDINATE_CHANNEL: subordinateChannel ?? 'ONLINE',
                        SUBORDINATE_PERCENT: dto.SUBORDINATE_PERCENT ?? 100,
                        SUBORDINATE_MIN_COUNT: dto.SUBORDINATE_MIN_COUNT ?? 0,
                        SUBORDINATE_TOTAL_KNOWN: totalKnown,
                        CREATED_BY: actor,
                        CREATED_AT: now,
                        UPDATED_BY: actor,
                        UPDATED_AT: now,
                    });
                    const saved = await evalRepo.save(created);
                    evaluateeId = saved.EVALUATEE_ID;
                }

                // Replace peers for this evaluatee
                await peerRepo.delete({ EVALUATEE_ID: evaluateeId });
                const peers = this.normalizePeerInputs(
                    empno,
                    dto.PEER_EMPNOS,
                    dto.PEERS,
                    dto.PEER_CHANNELS,
                );
                if (peers.length > 0) {
                    const peerEntities = peers.map((peer) =>
                        peerRepo.create({
                            EVALUATEE_ID: evaluateeId,
                            PEER_EMPNO_HASH: hashVoiceValue(peer.empno),
                            PEER_EMPNO_ENC: encryptVoiceValue(peer.empno),
                            EVALUATION_CHANNEL: peer.channel,
                            ANONYMOUS_CODE: null,
                            CREATED_BY: actor,
                            CREATED_AT: now,
                            UPDATED_BY: actor,
                            UPDATED_AT: now,
                        }),
                    );
                    await peerRepo.save(peerEntities);
                }

                // Anti-Bias: clear sampled subordinates whenever evaluatee config is updated
                await subRepo.delete({ EVALUATEE_ID: evaluateeId });

                await this.syncAssignmentsForEvaluatees(
                    manager,
                    period,
                    [evaluateeId],
                    actor,
                    now,
                );

                await writeVoiceAuditLog(manager, {
                    ACTOR_EMPNO: actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: existing ? 'UPDATE_EVALUATEE' : 'CREATE_EVALUATEE',
                    TARGET_TABLE: 'VOICE_PERIOD_EVALUATEES',
                    TARGET_RECORD_ID: evaluateeId,
                    PERIOD_ID: periodId,
                    TARGET_EMPNO_HASH: empnoHash,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Upserted evaluatee with ${peers.length} peer(s); cleared sampled subordinates`,
                });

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
        if (!Array.isArray(dto?.EMPNOS) || dto.EMPNOS.length === 0) {
            throw new UnprocessableEntityException('EMPNOS must be a non-empty array');
        }

        const normalizedEmpnos = Array.from(
            new Set(dto.EMPNOS.map((e) => normalizeEmpno(e)).filter((e) => e.length > 0)),
        );
        if (normalizedEmpnos.length === 0) {
            throw new UnprocessableEntityException('EMPNOS must contain at least one valid empno');
        }

        this.validateSubordinateRules(dto.SUBORDINATE_PERCENT, dto.SUBORDINATE_MIN_COUNT);

        const patch = dto.CHANNEL_PATCH;
        const selfChannel =
            patch?.SELF !== undefined
                ? this.validateChannel(patch.SELF, 'CHANNEL_PATCH.SELF')
                : undefined;
        const managerChannel =
            patch?.MANAGER !== undefined
                ? this.validateChannel(patch.MANAGER, 'CHANNEL_PATCH.MANAGER')
                : undefined;
        const peerAllChannel =
            patch?.PEER_ALL !== undefined
                ? this.validateChannel(patch.PEER_ALL, 'CHANNEL_PATCH.PEER_ALL')
                : undefined;
        const subordinateChannel =
            patch?.SUBORDINATE !== undefined
                ? this.validateChannel(patch.SUBORDINATE, 'CHANNEL_PATCH.SUBORDINATE')
                : undefined;

        const empnoHashes = normalizedEmpnos.map((e) => hashVoiceValue(e));
        const actor = resolveVoiceActor(dto.UPDATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);

                const matched = await evalRepo.find({
                    where: {
                        PERIOD_ID: periodId,
                        EMPNO_HASH: In(empnoHashes),
                    },
                });

                const matchedIds: number[] = [];

                for (const row of matched) {
                    matchedIds.push(row.EVALUATEE_ID);
                    const updatePayload: Partial<VOICE_PERIOD_EVALUATEES> = {
                        UPDATED_BY: actor ?? row.UPDATED_BY,
                        UPDATED_AT: now,
                    };

                    if (dto.IS_INCLUDED !== undefined) {
                        updatePayload.IS_INCLUDED = dto.IS_INCLUDED ? 1 : 0;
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
                    if (selfChannel !== undefined) {
                        updatePayload.SELF_CHANNEL = selfChannel;
                    }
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

                await this.syncAssignmentsForEvaluatees(
                    manager,
                    period,
                    matchedIds,
                    actor,
                    now,
                );

                await writeVoiceAuditLog(manager, {
                    ACTOR_EMPNO: actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'BULK_UPDATE_EVALUATEES',
                    TARGET_TABLE: 'VOICE_PERIOD_EVALUATEES',
                    PERIOD_ID: periodId,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Bulk updated ${matchedIds.length} evaluatee(s)`,
                });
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
        if (!Array.isArray(dto?.EMPNOS) || dto.EMPNOS.length === 0) {
            throw new UnprocessableEntityException('EMPNOS must be a non-empty array');
        }

        const normalizedEmpnos = Array.from(
            new Set(dto.EMPNOS.map((e) => normalizeEmpno(e)).filter((e) => e.length > 0)),
        );
        if (normalizedEmpnos.length === 0) {
            throw new UnprocessableEntityException('EMPNOS must contain at least one valid empno');
        }

        const empnoHashes = normalizedEmpnos.map((e) => hashVoiceValue(e));
        const actor = resolveVoiceActor(dto.UPDATED_BY, audit?.actor);

        return this.withVoiceConnection(credentials, async (ds) => {
            await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);
                const subRepo = manager.getRepository(VOICE_EVALUATEE_SUBS);
                const assignmentRepo = manager.getRepository(VOICE_ASSIGNMENTS);

                const matched = await evalRepo.find({
                    where: {
                        PERIOD_ID: periodId,
                        EMPNO_HASH: In(empnoHashes),
                    },
                });

                if (matched.length === 0) {
                    return;
                }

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
                await peerRepo.delete({ EVALUATEE_ID: In(matchedIds) });
                await subRepo.delete({ EVALUATEE_ID: In(matchedIds) });
                await evalRepo.delete({ EVALUATEE_ID: In(matchedIds) });

                await writeVoiceAuditLog(manager, {
                    ACTOR_EMPNO: actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'DELETE_EVALUATEES',
                    TARGET_TABLE: 'VOICE_PERIOD_EVALUATEES',
                    PERIOD_ID: periodId,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Deleted ${matchedIds.length} evaluatee(s)`,
                });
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

        for (const item of dto.ITEMS) {
            this.validateEmpnoRequired(item?.EMPNO, 'EMPNO');
            this.validateSubordinateRules(item.SUBORDINATE_PERCENT, item.SUBORDINATE_MIN_COUNT);
            if (item.SELF_CHANNEL !== undefined) {
                this.validateChannel(item.SELF_CHANNEL, 'SELF_CHANNEL');
            }
            if (item.MANAGER_CHANNEL !== undefined) {
                this.validateChannel(item.MANAGER_CHANNEL, 'MANAGER_CHANNEL');
            }
            if (item.SUBORDINATE_CHANNEL !== undefined) {
                this.validateChannel(item.SUBORDINATE_CHANNEL, 'SUBORDINATE_CHANNEL');
            }
        }

        const hasPeerColumn = Boolean(dto.HAS_PEER_COLUMN);
        const actor = resolveVoiceActor(dto.UPDATED_BY, dto.CREATED_BY, audit?.actor);
        const now = new Date();

        return this.withVoiceConnection(credentials, async (ds) => {
            const period = await this.ensurePeriodExists(ds, periodId);

            await ds.transaction(async (manager) => {
                const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
                const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);

                const existingRows = await evalRepo.find({
                    where: { PERIOD_ID: periodId },
                });
                const existingByHash = new Map<string, VOICE_PERIOD_EVALUATEES>(
                    existingRows.map((row) => [row.EMPNO_HASH, row]),
                );

                const touchedIds = new Set<number>();
                let createdCount = 0;
                let updatedCount = 0;

                for (const item of dto.ITEMS) {
                    const empno = normalizeEmpno(item.EMPNO);
                    const empnoHash = hashVoiceValue(empno);
                    const existing = existingByHash.get(empnoHash);

                    const managerEmpnoProvided = item.MANAGER_EMPNO !== undefined;
                    const normalizedManagerEmpno = managerEmpnoProvided
                        ? item.MANAGER_EMPNO
                            ? normalizeEmpno(item.MANAGER_EMPNO)
                            : null
                        : undefined;

                    let evaluateeId: number;

                    if (existing) {
                        const totalKnown =
                            item.SUBORDINATE_TOTAL_KNOWN !== undefined &&
                            item.SUBORDINATE_TOTAL_KNOWN !== null
                                ? Math.max(0, Number(item.SUBORDINATE_TOTAL_KNOWN))
                                : (existing.SUBORDINATE_TOTAL_KNOWN ?? 0);
                        const requestedSubEnabled =
                            item.SUBORDINATE_ENABLED !== undefined
                                ? item.SUBORDINATE_ENABLED
                                    ? 1
                                    : 0
                                : existing.SUBORDINATE_ENABLED;
                        const subEnabled = totalKnown === 0 ? 0 : requestedSubEnabled;

                        // Preserve existing channels on existing evaluatees
                        await evalRepo.update(
                            { EVALUATEE_ID: existing.EVALUATEE_ID },
                            {
                                POSITION_CONFIG_ID:
                                    item.POSITION_CONFIG_ID !== undefined
                                        ? item.POSITION_CONFIG_ID
                                        : existing.POSITION_CONFIG_ID,
                                SNAPSHOT_EMP_NAME_ENC:
                                    item.SNAPSHOT_EMP_NAME !== undefined
                                        ? item.SNAPSHOT_EMP_NAME
                                            ? encryptVoiceValue(item.SNAPSHOT_EMP_NAME.trim())
                                            : null
                                        : existing.SNAPSHOT_EMP_NAME_ENC,
                                SNAPSHOT_POS_CODE:
                                    item.SNAPSHOT_POS_CODE !== undefined
                                        ? item.SNAPSHOT_POS_CODE
                                        : existing.SNAPSHOT_POS_CODE,
                                SNAPSHOT_POS_NAME:
                                    item.SNAPSHOT_POS_NAME !== undefined
                                        ? item.SNAPSHOT_POS_NAME
                                        : existing.SNAPSHOT_POS_NAME,
                                SNAPSHOT_DIV_CODE:
                                    item.SNAPSHOT_DIV_CODE !== undefined
                                        ? item.SNAPSHOT_DIV_CODE
                                        : existing.SNAPSHOT_DIV_CODE,
                                SNAPSHOT_DIV_NAME:
                                    item.SNAPSHOT_DIV_NAME !== undefined
                                        ? item.SNAPSHOT_DIV_NAME
                                        : existing.SNAPSHOT_DIV_NAME,
                                SNAPSHOT_DEPT_CODE:
                                    item.SNAPSHOT_DEPT_CODE !== undefined
                                        ? item.SNAPSHOT_DEPT_CODE
                                        : existing.SNAPSHOT_DEPT_CODE,
                                SNAPSHOT_DEPT_NAME:
                                    item.SNAPSHOT_DEPT_NAME !== undefined
                                        ? item.SNAPSHOT_DEPT_NAME
                                        : existing.SNAPSHOT_DEPT_NAME,
                                SNAPSHOT_SEC_CODE:
                                    item.SNAPSHOT_SEC_CODE !== undefined
                                        ? item.SNAPSHOT_SEC_CODE
                                        : existing.SNAPSHOT_SEC_CODE,
                                SNAPSHOT_SEC_NAME:
                                    item.SNAPSHOT_SEC_NAME !== undefined
                                        ? item.SNAPSHOT_SEC_NAME
                                        : existing.SNAPSHOT_SEC_NAME,
                                IS_INCLUDED:
                                    item.IS_INCLUDED !== undefined
                                        ? item.IS_INCLUDED
                                            ? 1
                                            : 0
                                        : existing.IS_INCLUDED,
                                MANAGER_EMPNO_HASH: managerEmpnoProvided
                                    ? normalizedManagerEmpno
                                        ? hashVoiceValue(normalizedManagerEmpno)
                                        : null
                                    : existing.MANAGER_EMPNO_HASH,
                                MANAGER_EMPNO_ENC: managerEmpnoProvided
                                    ? normalizedManagerEmpno
                                        ? encryptVoiceValue(normalizedManagerEmpno)
                                        : null
                                    : existing.MANAGER_EMPNO_ENC,
                                SUBORDINATE_ENABLED: subEnabled,
                                SUBORDINATE_PERCENT:
                                    item.SUBORDINATE_PERCENT ?? existing.SUBORDINATE_PERCENT,
                                SUBORDINATE_MIN_COUNT:
                                    item.SUBORDINATE_MIN_COUNT ?? existing.SUBORDINATE_MIN_COUNT,
                                SUBORDINATE_TOTAL_KNOWN: totalKnown,
                                UPDATED_BY: actor ?? existing.UPDATED_BY,
                                UPDATED_AT: now,
                            },
                        );
                        evaluateeId = existing.EVALUATEE_ID;
                        updatedCount++;
                    } else {
                        const totalKnown =
                            item.SUBORDINATE_TOTAL_KNOWN !== undefined &&
                            item.SUBORDINATE_TOTAL_KNOWN !== null
                                ? Math.max(0, Number(item.SUBORDINATE_TOTAL_KNOWN))
                                : 0;
                        const subEnabled =
                            totalKnown === 0
                                ? 0
                                : item.SUBORDINATE_ENABLED !== undefined
                                  ? item.SUBORDINATE_ENABLED
                                      ? 1
                                      : 0
                                  : 1;

                        const created = evalRepo.create({
                            PERIOD_ID: periodId,
                            EMPNO_HASH: empnoHash,
                            EMPNO_ENC: encryptVoiceValue(empno),
                            POSITION_CONFIG_ID: item.POSITION_CONFIG_ID ?? null,
                            SNAPSHOT_EMP_NAME_ENC: item.SNAPSHOT_EMP_NAME
                                ? encryptVoiceValue(item.SNAPSHOT_EMP_NAME.trim())
                                : null,
                            SNAPSHOT_POS_CODE: item.SNAPSHOT_POS_CODE ?? null,
                            SNAPSHOT_POS_NAME: item.SNAPSHOT_POS_NAME ?? null,
                            SNAPSHOT_DIV_CODE: item.SNAPSHOT_DIV_CODE ?? null,
                            SNAPSHOT_DIV_NAME: item.SNAPSHOT_DIV_NAME ?? null,
                            SNAPSHOT_DEPT_CODE: item.SNAPSHOT_DEPT_CODE ?? null,
                            SNAPSHOT_DEPT_NAME: item.SNAPSHOT_DEPT_NAME ?? null,
                            SNAPSHOT_SEC_CODE: item.SNAPSHOT_SEC_CODE ?? null,
                            SNAPSHOT_SEC_NAME: item.SNAPSHOT_SEC_NAME ?? null,
                            IS_INCLUDED:
                                item.IS_INCLUDED !== undefined ? (item.IS_INCLUDED ? 1 : 0) : 1,
                            SELF_CHANNEL: item.SELF_CHANNEL
                                ? this.validateChannel(item.SELF_CHANNEL, 'SELF_CHANNEL')
                                : 'ONLINE',
                            MANAGER_EMPNO_HASH: normalizedManagerEmpno
                                ? hashVoiceValue(normalizedManagerEmpno)
                                : null,
                            MANAGER_EMPNO_ENC: normalizedManagerEmpno
                                ? encryptVoiceValue(normalizedManagerEmpno)
                                : null,
                            MANAGER_CHANNEL: item.MANAGER_CHANNEL
                                ? this.validateChannel(item.MANAGER_CHANNEL, 'MANAGER_CHANNEL')
                                : 'ONLINE',
                            SUBORDINATE_ENABLED: subEnabled,
                            SUBORDINATE_CHANNEL: item.SUBORDINATE_CHANNEL
                                ? this.validateChannel(
                                      item.SUBORDINATE_CHANNEL,
                                      'SUBORDINATE_CHANNEL',
                                  )
                                : 'ONLINE',
                            SUBORDINATE_PERCENT: item.SUBORDINATE_PERCENT ?? 100,
                            SUBORDINATE_MIN_COUNT: item.SUBORDINATE_MIN_COUNT ?? 0,
                            SUBORDINATE_TOTAL_KNOWN: totalKnown,
                            CREATED_BY: actor,
                            CREATED_AT: now,
                            UPDATED_BY: actor,
                            UPDATED_AT: now,
                        });
                        const saved = await evalRepo.save(created);
                        existingByHash.set(empnoHash, saved);
                        evaluateeId = saved.EVALUATEE_ID;
                        createdCount++;
                    }

                    // If HAS_PEER_COLUMN === false, preserve existing VOICE_EVALUATEE_PEERS
                    if (hasPeerColumn) {
                        const existingPeers = await peerRepo.find({
                            where: { EVALUATEE_ID: evaluateeId },
                        });
                        const existingChannelByHash = new Map<string, string>(
                            existingPeers.map((p) => [p.PEER_EMPNO_HASH, p.EVALUATION_CHANNEL]),
                        );

                        await peerRepo.delete({ EVALUATEE_ID: evaluateeId });

                        const peers = this.normalizePeerInputs(empno, item.PEER_EMPNOS, item.PEERS);
                        if (peers.length > 0) {
                            const peerEntities = peers.map((peer) => {
                                const peerHash = hashVoiceValue(peer.empno);
                                const preservedChannel =
                                    existingChannelByHash.get(peerHash) ?? peer.channel ?? 'ONLINE';
                                return peerRepo.create({
                                    EVALUATEE_ID: evaluateeId,
                                    PEER_EMPNO_HASH: peerHash,
                                    PEER_EMPNO_ENC: encryptVoiceValue(peer.empno),
                                    EVALUATION_CHANNEL: preservedChannel,
                                    ANONYMOUS_CODE: null,
                                    CREATED_BY: actor,
                                    CREATED_AT: now,
                                    UPDATED_BY: actor,
                                    UPDATED_AT: now,
                                });
                            });
                            await peerRepo.save(peerEntities);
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

                await writeVoiceAuditLog(manager, {
                    ACTOR_EMPNO: actor || 'SYSTEM',
                    ACTOR_ROLE: audit?.role || 'HR_ADMIN',
                    ACTION_TYPE: 'IMPORT_EVALUATEES',
                    TARGET_TABLE: 'VOICE_PERIOD_EVALUATEES',
                    PERIOD_ID: periodId,
                    IP_ADDRESS: audit?.ipAddress ?? null,
                    USER_AGENT: audit?.userAgent ?? null,
                    DETAIL_NOTE: `Imported evaluatees: ${createdCount} created, ${updatedCount} updated (HAS_PEER_COLUMN=${hasPeerColumn})`,
                });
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
        if (evaluateeIds.length === 0) {
            return;
        }

        const evalRepo = manager.getRepository(VOICE_PERIOD_EVALUATEES);
        const peerRepo = manager.getRepository(VOICE_EVALUATEE_PEERS);
        const subRepo = manager.getRepository(VOICE_EVALUATEE_SUBS);
        const formRepo = manager.getRepository(VOICE_EVALUATION_FORMS);
        const assignmentRepo = manager.getRepository(VOICE_ASSIGNMENTS);

        const [evaluatees, peers, subs, existingAssignments, forms] = await Promise.all([
            evalRepo.find({ where: { EVALUATEE_ID: In(evaluateeIds) } }),
            peerRepo.find({
                where: { EVALUATEE_ID: In(evaluateeIds) },
                order: { EVALUATEE_PEER_ID: 'ASC' },
            }),
            subRepo.find({
                where: { EVALUATEE_ID: In(evaluateeIds) },
                order: { EVALUATEE_SUB_ID: 'ASC' },
            }),
            assignmentRepo.find({
                where: { PERIOD_ID: period.PERIOD_ID, EVALUATEE_ID: In(evaluateeIds) },
            }),
            formRepo.find({
                where: { EVALUATION_TYPE: period.EVALUATION_TYPE },
            }),
        ]);

        const formIdByKey = new Map<string, number>();
        for (const form of forms) {
            formIdByKey.set(`${form.POSITION_CONFIG_ID}:${form.EVALUATOR_TYPE}`, form.FORM_ID);
        }

        const peersByEvaluatee = new Map<number, VOICE_EVALUATEE_PEERS[]>();
        for (const p of peers) {
            const list = peersByEvaluatee.get(p.EVALUATEE_ID) ?? [];
            list.push(p);
            peersByEvaluatee.set(p.EVALUATEE_ID, list);
        }

        const subsByEvaluatee = new Map<number, VOICE_EVALUATEE_SUBS[]>();
        for (const s of subs) {
            const list = subsByEvaluatee.get(s.EVALUATEE_ID) ?? [];
            list.push(s);
            subsByEvaluatee.set(s.EVALUATEE_ID, list);
        }

        const existingByEvaluatee = new Map<number, VOICE_ASSIGNMENTS[]>();
        for (const a of existingAssignments) {
            const list = existingByEvaluatee.get(a.EVALUATEE_ID) ?? [];
            list.push(a);
            existingByEvaluatee.set(a.EVALUATEE_ID, list);
        }

        const toInsert: VOICE_ASSIGNMENTS[] = [];
        const toDeleteIds: number[] = [];

        for (const ev of evaluatees) {
            const existingList = existingByEvaluatee.get(ev.EVALUATEE_ID) ?? [];
            const existingByKey = new Map<string, VOICE_ASSIGNMENTS>();
            for (const a of existingList) {
                existingByKey.set(`${a.EVALUATOR_TYPE}:${a.EVALUATOR_EMPNO_HASH}`, a);
            }

            const desiredList: Array<{
                evaluatorType: string;
                evaluatorEmpnoHash: string;
                evaluatorEmpnoEnc: string;
                channel: string;
                anonymousCode: string | null;
            }> = [];

            if (Number(ev.IS_INCLUDED) === 1) {
                desiredList.push({
                    evaluatorType: 'SELF',
                    evaluatorEmpnoHash: ev.EMPNO_HASH,
                    evaluatorEmpnoEnc: ev.EMPNO_ENC,
                    channel: ev.SELF_CHANNEL || 'ONLINE',
                    anonymousCode: null,
                });

                if (ev.MANAGER_EMPNO_HASH && ev.MANAGER_EMPNO_ENC) {
                    desiredList.push({
                        evaluatorType: 'MANAGER',
                        evaluatorEmpnoHash: ev.MANAGER_EMPNO_HASH,
                        evaluatorEmpnoEnc: ev.MANAGER_EMPNO_ENC,
                        channel: ev.MANAGER_CHANNEL || 'ONLINE',
                        anonymousCode: null,
                    });
                }

                for (const peer of peersByEvaluatee.get(ev.EVALUATEE_ID) ?? []) {
                    desiredList.push({
                        evaluatorType: 'PEER',
                        evaluatorEmpnoHash: peer.PEER_EMPNO_HASH,
                        evaluatorEmpnoEnc: peer.PEER_EMPNO_ENC,
                        channel: peer.EVALUATION_CHANNEL || 'ONLINE',
                        anonymousCode: peer.ANONYMOUS_CODE ?? null,
                    });
                }

                if (Number(ev.SUBORDINATE_ENABLED) === 1) {
                    for (const sub of subsByEvaluatee.get(ev.EVALUATEE_ID) ?? []) {
                        desiredList.push({
                            evaluatorType: 'SUBORDINATE',
                            evaluatorEmpnoHash: sub.SUB_EMPNO_HASH,
                            evaluatorEmpnoEnc: sub.SUB_EMPNO_ENC,
                            channel: sub.EVALUATION_CHANNEL || ev.SUBORDINATE_CHANNEL || 'ONLINE',
                            anonymousCode: sub.ANONYMOUS_CODE ?? null,
                        });
                    }
                }
            }

            const desiredKeys = new Set<string>();

            for (const item of desiredList) {
                const key = `${item.evaluatorType}:${item.evaluatorEmpnoHash}`;
                desiredKeys.add(key);

                const formId =
                    ev.POSITION_CONFIG_ID !== null && ev.POSITION_CONFIG_ID !== undefined
                        ? (formIdByKey.get(`${ev.POSITION_CONFIG_ID}:${item.evaluatorType}`) ?? null)
                        : null;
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

    private async withVoiceConnection<T>(
        credentials: string,
        fn: (ds: DataSource) => Promise<T>,
    ): Promise<T> {
        return this.voiceConnection.withConnection(credentials, VOICE_EVALUATEE_ENTITIES, fn);
    }

    private async ensurePeriodExists(
        ds: DataSource,
        periodId: number,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        return this.voiceConnection.ensurePeriodExists(ds, periodId);
    }

    private async loadPeriodEvaluatees(
        ds: DataSource,
        periodId: number,
        manager?: EntityManager,
    ): Promise<EvaluateeResponse[]> {
        const evalRepo = manager
            ? manager.getRepository(VOICE_PERIOD_EVALUATEES)
            : ds.getRepository(VOICE_PERIOD_EVALUATEES);
        const peerRepo = manager
            ? manager.getRepository(VOICE_EVALUATEE_PEERS)
            : ds.getRepository(VOICE_EVALUATEE_PEERS);

        const evaluatees = await evalRepo.find({
            where: { PERIOD_ID: periodId },
            order: { EVALUATEE_ID: 'ASC' },
        });

        if (evaluatees.length === 0) {
            return [];
        }

        const ids = evaluatees.map((e) => e.EVALUATEE_ID);
        const peers = await peerRepo.find({
            where: { EVALUATEE_ID: In(ids) },
            order: { EVALUATEE_PEER_ID: 'ASC' },
        });

        const peersByEvaluateeId = new Map<number, VOICE_EVALUATEE_PEERS[]>();
        for (const peer of peers) {
            const list = peersByEvaluateeId.get(peer.EVALUATEE_ID) ?? [];
            list.push(peer);
            peersByEvaluateeId.set(peer.EVALUATEE_ID, list);
        }

        return evaluatees.map((row) =>
            this.formatEvaluateeResponse(row, peersByEvaluateeId.get(row.EVALUATEE_ID) ?? []),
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
        const peers = await ds.getRepository(VOICE_EVALUATEE_PEERS).find({
            where: { EVALUATEE_ID: evaluateeId },
            order: { EVALUATEE_PEER_ID: 'ASC' },
        });
        return this.formatEvaluateeResponse(row, peers);
    }

    private formatEvaluateeResponse(
        row: VOICE_PERIOD_EVALUATEES,
        peers: VOICE_EVALUATEE_PEERS[],
    ): EvaluateeResponse {
        const decryptedEmpno = decryptVoiceValue(row.EMPNO_ENC);
        const decryptedName = decryptVoiceValue(row.SNAPSHOT_EMP_NAME_ENC);
        const decryptedManager = decryptVoiceValue(row.MANAGER_EMPNO_ENC);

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

        return {
            ...row,
            EMPNO: decryptedEmpno,
            SNAPSHOT_EMP_NAME: decryptedName,
            MANAGER_EMPNO: decryptedManager,
            PEERS: peerResponses,
            PEER_EMPNOS: peerEmpnos,
            SAMPLED_SUBORDINATE_EMPNOS: [],
            ALLOW_ADMIN_EDITING_MAP: {
                SELF: row.SELF_CHANNEL === 'PAPER',
                MANAGER: row.MANAGER_CHANNEL === 'PAPER',
                PEERS: peerAllowMap,
                SUBORDINATE: row.SUBORDINATE_CHANNEL === 'PAPER',
            },
        };
    }

    private validateEmpnoRequired(value: string | undefined | null, fieldName: string): string {
        const normalized = normalizeEmpno(value ?? '');
        if (!normalized) {
            throw new UnprocessableEntityException(`${fieldName} is required`);
        }
        return normalized;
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
        if (percent !== undefined) {
            if (
                typeof percent !== 'number' ||
                Number.isNaN(percent) ||
                percent < 0 ||
                percent > 100
            ) {
                throw new UnprocessableEntityException(
                    'SUBORDINATE_PERCENT must be between 0 and 100',
                );
            }
        }
        if (minCount !== undefined) {
            if (
                typeof minCount !== 'number' ||
                Number.isNaN(minCount) ||
                !Number.isInteger(minCount) ||
                minCount < 0
            ) {
                throw new UnprocessableEntityException(
                    'SUBORDINATE_MIN_COUNT must be an integer >= 0',
                );
            }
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

        if (Array.isArray(peers) && peers.length > 0) {
            for (const p of peers) {
                const empno = normalizeEmpno(p?.PEER_EMPNO ?? '');
                if (!empno || empno === selfNormalized || seen.has(empno)) {
                    continue;
                }
                seen.add(empno);
                const channel = p.EVALUATION_CHANNEL
                    ? this.validateChannel(p.EVALUATION_CHANNEL, 'PEERS.EVALUATION_CHANNEL')
                    : (channelMap.get(empno) ?? 'ONLINE');
                result.push({ empno, channel });
            }
        }

        if (Array.isArray(peerEmpnos) && peerEmpnos.length > 0) {
            for (const raw of peerEmpnos) {
                const empno = normalizeEmpno(raw ?? '');
                if (!empno || empno === selfNormalized || seen.has(empno)) {
                    continue;
                }
                seen.add(empno);
                result.push({
                    empno,
                    channel: channelMap.get(empno) ?? 'ONLINE',
                });
            }
        }

        return result;
    }
}
