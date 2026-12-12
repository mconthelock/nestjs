import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { Brackets, DataSource, SelectQueryBuilder } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { FiltersDto } from 'src/common/dto/filter.dto';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';
import { CONTRACT_ATTACHMENTS } from 'src/common/Entities/gpreport/table/CONTRACT_ATTACHMENTS.entity';
import { CONTRACT_RUNNING } from 'src/common/Entities/gpreport/table/CONTRACT_RUNNING.entity';
import { CONTRACT_AUDIT_LOG } from 'src/common/Entities/gpreport/table/CONTRACT_AUDIT_LOG.entity';
import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';
import { QueryRecordDto } from './dto/query-record.dto';

const RECORD_ALLOWED_FILTER_FIELDS = [
    'CONTRACT_ID',
    'CONTRACT_NO',
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'CYEAR2',
    'NRUNNO',
    'CONTRACT_NAME',
    'CONTRACT_TYPE_ID',
    'PARTY_ID',
    'COMPANY_ROLE_ID',
    'SIGNED_STATUS',
    'RECORD_STATUS',
    'CONFIDENTIALITY_LEVEL',
    'AUTH_SIGN_TYPE',
    'SIGNING_DATE',
    'START_DATE',
    'END_DATE',
    'IS_NO_END_DATE',
    'RENEWAL_TYPE',
    'CONTRACT_VALUE',
    'OWNER_EMPNO',
    'OWNER_NAME',
    'OWNER_SEC_CODE',
    'OWNER_DEPT_CODE',
    'OWNER_DIV_CODE',
    'OWNER_ORG_NAME',
    'HAS_ELEC_COPY',
    'APPROVED_BY',
    'CREATED_BY',
    'UPDATED_BY',
    'party.PARTY_NAME',
    'contractType.TYPE_NAME_TH',
    'contractType.TYPE_NAME_EN',
    'companyRole.ROLE_NAME_TH',
    'companyRole.ROLE_NAME_EN',
];

@Injectable()
export class ContractRecordsRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    private createBaseRecordQuery(): SelectQueryBuilder<CONTRACT_RECORD> {
        return this.getRepository(CONTRACT_RECORD)
            .createQueryBuilder('record')
            .leftJoinAndSelect('record.contractType', 'contractType')
            .leftJoinAndSelect('record.party', 'party')
            .leftJoinAndSelect('record.companyRole', 'companyRole')
            .leftJoinAndSelect(
                'record.attachments',
                'attachments',
                'attachments.IS_ACTIVE = :attActive',
                { attActive: 'Y' },
            )
            .leftJoinAndSelect('record.owner', 'owner')
            .leftJoinAndSelect('record.creator', 'creator')
            .leftJoinAndSelect('record.approver', 'approver');
    }

    private applyQueryFilters(qb: SelectQueryBuilder<CONTRACT_RECORD>, query?: QueryRecordDto) {
        if (!query) {
            qb.andWhere('record.RECORD_STATUS != :deletedStatus', { deletedStatus: 'DELETED' });
            return qb;
        }

        if (query.RECORD_STATUS) {
            if (query.RECORD_STATUS !== 'ALL') {
                qb.andWhere('record.RECORD_STATUS = :recordStatus', {
                    recordStatus: query.RECORD_STATUS,
                });
            }
        } else {
            qb.andWhere('record.RECORD_STATUS != :deletedStatus', { deletedStatus: 'DELETED' });
        }

        if (query.search?.trim()) {
            const keyword = `%${query.search.trim().toUpperCase()}%`;
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('UPPER(record.CONTRACT_NO) LIKE :keyword', { keyword })
                        .orWhere('UPPER(record.CONTRACT_NAME) LIKE :keyword', { keyword })
                        .orWhere('UPPER(record.OWNER_NAME) LIKE :keyword', { keyword })
                        .orWhere('UPPER(party.PARTY_NAME) LIKE :keyword', { keyword });
                }),
            );
        }

        if (query.SIGNED_STATUS) {
            qb.andWhere('record.SIGNED_STATUS = :signedStatus', {
                signedStatus: query.SIGNED_STATUS,
            });
        }

        if (query.CONTRACT_TYPE_ID !== undefined) {
            qb.andWhere('record.CONTRACT_TYPE_ID = :contractTypeId', {
                contractTypeId: query.CONTRACT_TYPE_ID,
            });
        }

        if (query.PARTY_ID !== undefined) {
            qb.andWhere('record.PARTY_ID = :partyId', { partyId: query.PARTY_ID });
        }

        if (query.COMPANY_ROLE_ID !== undefined) {
            qb.andWhere('record.COMPANY_ROLE_ID = :companyRoleId', {
                companyRoleId: query.COMPANY_ROLE_ID,
            });
        }

        if (query.CONFIDENTIALITY_LEVEL) {
            qb.andWhere('record.CONFIDENTIALITY_LEVEL = :confidentialityLevel', {
                confidentialityLevel: query.CONFIDENTIALITY_LEVEL,
            });
        }

        if (query.OWNER_EMPNO) {
            qb.andWhere('record.OWNER_EMPNO = :ownerEmpno', { ownerEmpno: query.OWNER_EMPNO });
        }

        if (query.OWNER_SEC_CODE) {
            qb.andWhere('record.OWNER_SEC_CODE = :ownerSecCode', {
                ownerSecCode: query.OWNER_SEC_CODE,
            });
        }

        if (query.OWNER_DEPT_CODE) {
            qb.andWhere('record.OWNER_DEPT_CODE = :ownerDeptCode', {
                ownerDeptCode: query.OWNER_DEPT_CODE,
            });
        }

        if (query.OWNER_DIV_CODE) {
            qb.andWhere('record.OWNER_DIV_CODE = :ownerDivCode', {
                ownerDivCode: query.OWNER_DIV_CODE,
            });
        }

        if (query.START_DATE_FROM) {
            qb.andWhere('record.START_DATE >= :startDateFrom', {
                startDateFrom: query.START_DATE_FROM,
            });
        }

        if (query.START_DATE_TO) {
            qb.andWhere('record.START_DATE <= :startDateTo', {
                startDateTo: query.START_DATE_TO,
            });
        }

        if (query.END_DATE_FROM) {
            qb.andWhere('record.END_DATE >= :endDateFrom', {
                endDateFrom: query.END_DATE_FROM,
            });
        }

        if (query.END_DATE_TO) {
            qb.andWhere('record.END_DATE <= :endDateTo', {
                endDateTo: query.END_DATE_TO,
            });
        }

        if (query.INCLUDE_EXPIRED_ONLY_5Y === 'Y') {
            const fiveYearsAgo = new Date();
            fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('record.SIGNED_STATUS != :expiredStatus', {
                        expiredStatus: 'EXPIRED',
                    }).orWhere('record.END_DATE >= :fiveYearsAgo', { fiveYearsAgo });
                }),
            );
        }

        return qb;
    }

    async findAll(query?: QueryRecordDto): Promise<CONTRACT_RECORD[]> {
        const qb = this.createBaseRecordQuery();
        this.applyQueryFilters(qb, query);
        return qb.orderBy('record.CONTRACT_ID', 'DESC').getMany();
    }

    async search(filters: FiltersDto): Promise<CONTRACT_RECORD[]> {
        const qb = this.createBaseRecordQuery();
        if (filters) {
            this.applyFilters(qb, 'record', filters, RECORD_ALLOWED_FILTER_FIELDS);
        }
        return qb.orderBy('record.CONTRACT_ID', 'DESC').getMany();
    }

    async findOneById(id: number): Promise<CONTRACT_RECORD | null> {
        return this.createBaseRecordQuery()
            .where('record.CONTRACT_ID = :id', { id })
            .getOne();
    }

    async findByContractNo(contractNo: string): Promise<CONTRACT_RECORD | null> {
        return this.getRepository(CONTRACT_RECORD).findOne({
            where: { CONTRACT_NO: contractNo },
        });
    }

    async createAndSave(data: Partial<CONTRACT_RECORD>): Promise<CONTRACT_RECORD> {
        const repo = this.getRepository(CONTRACT_RECORD);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async save(entity: CONTRACT_RECORD): Promise<CONTRACT_RECORD> {
        return this.getRepository(CONTRACT_RECORD).save(entity);
    }

    async findOwnerInfo(empno: string): Promise<AMECUSERALL | null> {
        return this.getRepository(AMECUSERALL).findOne({
            where: { SEMPNO: empno },
        });
    }

    async generateNextContractNo(divPrefix: string, year: number): Promise<string> {
        const normalizedPrefix = divPrefix.trim().toUpperCase();
        const repo = this.getRepository(CONTRACT_RUNNING);
        const now = new Date();

        const existing = await repo
            .createQueryBuilder('run')
            .setLock('pessimistic_write')
            .where('run.DIV_PREFIX = :divPrefix AND run.RUN_YEAR = :runYear', {
                divPrefix: normalizedPrefix,
                runYear: year,
            })
            .getOne();

        let nextRunNo = 1;
        if (existing) {
            nextRunNo = Number(existing.LAST_RUN_NO || 0) + 1;
            existing.LAST_RUN_NO = nextRunNo;
            existing.UPDATED_AT = now;
            await repo.save(existing);
        } else {
            const created = repo.create({
                DIV_PREFIX: normalizedPrefix,
                RUN_YEAR: year,
                LAST_RUN_NO: nextRunNo,
                UPDATED_AT: now,
            });
            await repo.save(created);
        }

        return `${normalizedPrefix}-${year}-${String(nextRunNo).padStart(4, '0')}`;
    }

    async findAttachmentsByContractId(contractId: number): Promise<CONTRACT_ATTACHMENTS[]> {
        return this.getRepository(CONTRACT_ATTACHMENTS).find({
            where: { CONTRACT_ID: contractId, IS_ACTIVE: 'Y' },
            order: { FILE_ID: 'ASC' },
        });
    }

    async findAttachmentById(fileId: number): Promise<CONTRACT_ATTACHMENTS | null> {
        return this.getRepository(CONTRACT_ATTACHMENTS).findOne({
            where: { FILE_ID: fileId },
        });
    }

    async createAttachment(data: Partial<CONTRACT_ATTACHMENTS>): Promise<CONTRACT_ATTACHMENTS> {
        const repo = this.getRepository(CONTRACT_ATTACHMENTS);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async saveAttachment(entity: CONTRACT_ATTACHMENTS): Promise<CONTRACT_ATTACHMENTS> {
        return this.getRepository(CONTRACT_ATTACHMENTS).save(entity);
    }

    async countActiveAttachments(contractId: number): Promise<number> {
        return this.getRepository(CONTRACT_ATTACHMENTS).count({
            where: { CONTRACT_ID: contractId, IS_ACTIVE: 'Y' },
        });
    }

    async createAuditLog(data: Partial<CONTRACT_AUDIT_LOG>): Promise<CONTRACT_AUDIT_LOG> {
        const repo = this.getRepository(CONTRACT_AUDIT_LOG);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async findAuditLogsByContractId(contractId: number): Promise<CONTRACT_AUDIT_LOG[]> {
        return this.getRepository(CONTRACT_AUDIT_LOG).find({
            where: { CONTRACT_ID: contractId },
            order: { ACTION_AT: 'DESC', LOG_ID: 'DESC' },
        });
    }

    async getDashboardStatusCounts(query?: QueryRecordDto) {
        const qb = this.getRepository(CONTRACT_RECORD)
            .createQueryBuilder('record')
            .leftJoin('record.party', 'party')
            .select('record.SIGNED_STATUS', 'SIGNED_STATUS')
            .addSelect('record.RECORD_STATUS', 'RECORD_STATUS')
            .addSelect('COUNT(1)', 'CNT');

        this.applyQueryFilters(qb, query);

        return qb
            .groupBy('record.SIGNED_STATUS')
            .addGroupBy('record.RECORD_STATUS')
            .getRawMany<{ SIGNED_STATUS: string; RECORD_STATUS: string; CNT: string }>();
    }

    async getDashboardDivisionCounts(query?: QueryRecordDto) {
        const qb = this.getRepository(CONTRACT_RECORD)
            .createQueryBuilder('record')
            .leftJoin('record.party', 'party')
            .select("NVL(record.OWNER_DIV_CODE, 'UNASSIGNED')", 'DIV_CODE')
            .addSelect('COUNT(1)', 'CNT');

        this.applyQueryFilters(qb, query);

        return qb
            .groupBy("NVL(record.OWNER_DIV_CODE, 'UNASSIGNED')")
            .orderBy('CNT', 'DESC')
            .getRawMany<{ DIV_CODE: string; CNT: string }>();
    }

    async findActiveRecordsForStatusSync(): Promise<CONTRACT_RECORD[]> {
        return this.getRepository(CONTRACT_RECORD)
            .createQueryBuilder('record')
            .where('record.RECORD_STATUS = :approved', { approved: 'APPROVED' })
            .andWhere("NVL(record.IS_NO_END_DATE, 'N') != 'Y'")
            .andWhere('record.END_DATE IS NOT NULL')
            .andWhere("NVL(record.SIGNED_STATUS, 'ACTIVE') != :terminated", {
                terminated: 'TERMINATED',
            })
            .getMany();
    }
}
