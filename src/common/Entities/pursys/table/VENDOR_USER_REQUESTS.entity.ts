import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

export enum VendorUserActionType {
    CREATE = 'CREATE',
    UPDATE = 'UPDATE',
    DELETE = 'DELETE',
}

export enum VendorUserRequestStatus {
    PENDING_APPROVAL = 'PENDING_APPROVAL',
    APPROVED = 'APPROVED',
    REJECTED = 'REJECTED',
    SYNC_FAILED = 'SYNC_FAILED',
}

@Entity({
    name: 'VENDOR_USER_REQUESTS',
    schema: 'PURSYS',
    database: 'pursys',
})
@Index('IDX_VUR_STATUS', ['STATUS'])
@Index('IDX_VUR_VND_CODE', ['VND_CODE'])
@Index('IDX_VUR_TARGET_USER', ['TARGET_USER_ID'])
@Index('IDX_VUR_LOGIN', ['USER_LOGIN'])
@Index('IDX_VUR_WEBFORM_KEY', [
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'CYEAR2',
    'NRUNNO',
])
export class VendorUserRequest {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'ACTION_TYPE', type: 'varchar', length: 20 })
    ACTION_TYPE: VendorUserActionType;

    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 30,
        default: VendorUserRequestStatus.PENDING_APPROVAL,
    })
    STATUS: VendorUserRequestStatus;

    @Column({ name: 'TARGET_USER_ID', type: 'int', nullable: true })
    TARGET_USER_ID: number | null;

    @Column({ name: 'VND_CODE', type: 'varchar', length: 20 })
    VND_CODE: string;

    @Column({ name: 'VND_NAME', type: 'varchar', length: 255, nullable: true })
    VND_NAME: string | null;

    @Column({ name: 'USER_NAME', type: 'varchar', length: 150 })
    USER_NAME: string;

    @Column({ name: 'USER_LOGIN', type: 'varchar', length: 50 })
    USER_LOGIN: string;

    @Column({ name: 'USER_EMAIL', type: 'varchar', length: 150 })
    USER_EMAIL: string;

    @Column({ name: 'USER_PHONE', type: 'varchar', length: 50, nullable: true })
    USER_PHONE: string | null;

    @Column({ name: 'USER_ROLE', type: 'varchar', length: 100, nullable: true })
    USER_ROLE: string | null;

    @Column({ name: 'USER_STATUS', type: 'varchar', length: 20, nullable: true })
    USER_STATUS: string | null;

    @Column({ name: 'BEFORE_SNAPSHOT', type: 'text', nullable: true })
    BEFORE_SNAPSHOT: string | null;

    @Column({ name: 'AFTER_SNAPSHOT', type: 'text', nullable: true })
    AFTER_SNAPSHOT: string | null;

    @Column({ name: 'REMARK', type: 'varchar', length: 500, nullable: true })
    REMARK: string | null;

    @Column({ name: 'REQUESTER_EMPNO', type: 'varchar', length: 20 })
    REQUESTER_EMPNO: string;

    @Column({ name: 'APPROVED_BY', type: 'varchar', length: 20, nullable: true })
    APPROVED_BY: string | null;

    @Column({ name: 'APPROVED_AT', type: 'datetime', nullable: true })
    APPROVED_AT: Date | null;

    @Column({ name: 'SYNCED_AT', type: 'datetime', nullable: true })
    SYNCED_AT: Date | null;

    @Column({ name: 'SYNC_ERROR', type: 'varchar', length: 1000, nullable: true })
    SYNC_ERROR: string | null;

    @Column({ name: 'NFRMNO', type: 'int', nullable: true })
    NFRMNO: number | null;

    @Column({ name: 'VORGNO', type: 'varchar', length: 20, nullable: true })
    VORGNO: string | null;

    @Column({ name: 'CYEAR', type: 'varchar', length: 10, nullable: true })
    CYEAR: string | null;

    @Column({ name: 'CYEAR2', type: 'varchar', length: 10, nullable: true })
    CYEAR2: string | null;

    @Column({ name: 'NRUNNO', type: 'int', nullable: true })
    NRUNNO: number | null;

    @Column({ name: 'FORM_NO', type: 'varchar', length: 50, nullable: true })
    FORM_NO: string | null;

    @CreateDateColumn({ name: 'CREATED_AT' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT' })
    UPDATED_AT: Date;
}
