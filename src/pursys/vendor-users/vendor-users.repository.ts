import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    VendorUserRequest,
    VendorUserRequestStatus,
} from 'src/common/Entities/pursys/table/VENDOR_USER_REQUESTS.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';

export interface VendorUserWebformKey {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

@Injectable()
export class VendorUsersRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(
        data: Partial<VendorUserRequest>,
    ): Promise<VendorUserRequest> {
        const repo = this.getRepository(VendorUserRequest);
        return repo.save(repo.create(data));
    }

    async findRequestById(id: number): Promise<VendorUserRequest | null> {
        return this.getRepository(VendorUserRequest).findOne({
            where: { ID: id },
        });
    }

    async findByFormKey(
        key: VendorUserWebformKey,
    ): Promise<VendorUserRequest | null> {
        return this.getRepository(VendorUserRequest).findOne({
            where: {
                NFRMNO: Number(key.NFRMNO),
                VORGNO: String(key.VORGNO).trim(),
                CYEAR: String(key.CYEAR).trim(),
                CYEAR2: String(key.CYEAR2).trim(),
                NRUNNO: Number(key.NRUNNO),
            },
        });
    }

    async findPendingByTargetUserId(
        targetUserId: number,
    ): Promise<VendorUserRequest | null> {
        return this.getRepository(VendorUserRequest).findOne({
            where: {
                TARGET_USER_ID: targetUserId,
                STATUS: VendorUserRequestStatus.PENDING_APPROVAL,
            },
        });
    }

    async findPendingByLogin(login: string): Promise<VendorUserRequest | null> {
        return this.getRepository(VendorUserRequest).findOne({
            where: {
                USER_LOGIN: login,
                STATUS: VendorUserRequestStatus.PENDING_APPROVAL,
            },
        });
    }

    async findAllPending(): Promise<VendorUserRequest[]> {
        return this.getRepository(VendorUserRequest).find({
            where: { STATUS: VendorUserRequestStatus.PENDING_APPROVAL },
            order: { CREATED_AT: 'DESC' },
        });
    }

    async searchRequests(filters: {
        STATUS?: string;
        ACTION_TYPE?: string;
        VND_CODE?: string;
        REQUESTER_EMPNO?: string;
    }): Promise<VendorUserRequest[]> {
        const qb = this.getRepository(VendorUserRequest)
            .createQueryBuilder('r')
            .orderBy('r.CREATED_AT', 'DESC');

        if (filters.STATUS) {
            qb.andWhere('r.STATUS = :status', { status: filters.STATUS });
        }
        if (filters.ACTION_TYPE) {
            qb.andWhere('r.ACTION_TYPE = :actionType', {
                actionType: filters.ACTION_TYPE,
            });
        }
        if (filters.VND_CODE) {
            qb.andWhere('r.VND_CODE = :vndCode', { vndCode: filters.VND_CODE });
        }
        if (filters.REQUESTER_EMPNO) {
            qb.andWhere('r.REQUESTER_EMPNO = :req', {
                req: filters.REQUESTER_EMPNO,
            });
        }

        return qb.getMany();
    }

    async findFormMaster(vaname: string): Promise<FORMMST | null> {
        return this.getRepository(FORMMST).findOne({
            where: { VANAME: vaname, CSTATUS: '1' },
        });
    }

    async findFormRow(key: VendorUserWebformKey): Promise<FORM | null> {
        return this.getRepository(FORM).findOne({
            where: {
                NFRMNO: Number(key.NFRMNO),
                VORGNO: String(key.VORGNO).trim(),
                CYEAR: String(key.CYEAR).trim(),
                CYEAR2: String(key.CYEAR2).trim(),
                NRUNNO: Number(key.NRUNNO),
            },
        });
    }

    async findFlowRows(key: VendorUserWebformKey): Promise<FLOW[]> {
        return this.getRepository(FLOW).find({
            where: {
                NFRMNO: Number(key.NFRMNO),
                VORGNO: String(key.VORGNO).trim(),
                CYEAR: String(key.CYEAR).trim(),
                CYEAR2: String(key.CYEAR2).trim(),
                NRUNNO: Number(key.NRUNNO),
            },
            order: { CSTEPNO: 'ASC' },
        });
    }
}
