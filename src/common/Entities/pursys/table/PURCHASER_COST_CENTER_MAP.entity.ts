import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import {
    boolIntTransformer,
    numericTransformer,
} from 'src/common/utils/typeorm-transformers';

export enum PurchaserApprovalMode {
    SINGLE = 'SINGLE',
    ANY_IN_GROUP = 'ANY_IN_GROUP',
}

export enum PurchaserApproverType {
    EMPNO = 'EMPNO',
    ORG_POS = 'ORG_POS',
    ORG_TREE_MGR = 'ORG_TREE_MGR',
}

@Entity({
    name: 'PURCHASER_COST_CENTER_MAP',
    schema: 'PURSYS',
    database: 'pursys',
})
@Index('IDX_PUR_CC_MAP_CC', ['COST_CENTER_ID', 'IS_ACTIVE'])
@Index('IDX_PUR_CC_MAP_EMP', ['PURCHASER_EMPNO', 'IS_ACTIVE'])
export class PurchaserCostCenterMap {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'COST_CENTER_ID', type: 'varchar', length: 30 })
    COST_CENTER_ID: string;

    @Column({
        name: 'APPROVER_TYPE',
        type: 'varchar',
        length: 20,
        default: PurchaserApproverType.EMPNO,
    })
    APPROVER_TYPE: PurchaserApproverType;

    @Column({
        name: 'PURCHASER_EMPNO',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    PURCHASER_EMPNO: string | null;

    @Column({
        name: 'APPROVER_ORG_ID',
        type: 'varchar',
        length: 30,
        nullable: true,
    })
    APPROVER_ORG_ID: string | null;

    @Column({
        name: 'APPROVER_POS_NO',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    APPROVER_POS_NO: string | null;

    @Column({ name: 'STEP_ORDER', type: 'int', default: 1 })
    STEP_ORDER: number;

    @Column({
        name: 'MIN_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    MIN_AMOUNT_THB: number;

    @Column({
        name: 'MAX_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        nullable: true,
        transformer: numericTransformer,
    })
    MAX_AMOUNT_THB: number | null;

    @Column({
        name: 'ROLE_LABEL',
        type: 'varchar',
        length: 100,
        nullable: true,
    })
    ROLE_LABEL: string | null;

    @Column({
        name: 'APPROVAL_MODE',
        type: 'varchar',
        length: 20,
        default: PurchaserApprovalMode.ANY_IN_GROUP,
    })
    APPROVAL_MODE: PurchaserApprovalMode;

    @Column({
        name: 'IS_PRIMARY',
        type: 'smallint',
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_PRIMARY: boolean;

    @Column({
        name: 'IS_ACTIVE',
        type: 'smallint',
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_ACTIVE: boolean;

    @Column({ name: 'CREATED_BY', type: 'varchar', length: 20, nullable: true })
    CREATED_BY: string | null;

    @Column({ name: 'UPDATED_BY', type: 'varchar', length: 20, nullable: true })
    UPDATED_BY: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;
}
