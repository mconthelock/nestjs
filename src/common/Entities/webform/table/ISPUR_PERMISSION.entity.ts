import { Column, Entity, PrimaryColumn } from 'typeorm';
import { DataScope } from '../../docinv/table/APP_PERMISSIONS_GROUP.entity';
import { PermissionEffect } from '../../docinv/table/APP_PERMISSIONS_USER.entity';

@Entity({ name: 'ISPUR_PERMISSION', schema: 'WEBFORM', database: 'webform' })
export class ISPUR_PERMISSION {
    @PrimaryColumn()
    NFRMNO: number;

    @PrimaryColumn()
    VORGNO: string;

    @PrimaryColumn()
    CYEAR: string;

    @PrimaryColumn()
    CYEAR2: string;

    @PrimaryColumn()
    NRUNNO: number;

    @PrimaryColumn()
    PERM_KEY: string;

    @Column({ default: 'ALLOW' })
    EFFECT: PermissionEffect;

    @Column({ nullable: true })
    DATA_SCOPE: DataScope | null;

    @Column({ nullable: true })
    REMARK: string | null;
}
