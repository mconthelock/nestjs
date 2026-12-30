import { Column, Entity, PrimaryColumn } from 'typeorm';
import { DataScope } from './APP_PERMISSIONS_GROUP.entity';

export type PermissionEffect = 'ALLOW' | 'DENY';

@Entity({ name: 'APP_PERMISSIONS_USER', schema: 'DOCINV', database: 'docinv' })
export class APP_PERMISSIONS_USER {
    @PrimaryColumn()
    PROGRAM: number;

    @PrimaryColumn()
    USERS_ID: string;

    @PrimaryColumn()
    PERM_KEY: string;

    @Column()
    EFFECT: PermissionEffect;

    @Column()
    DATA_SCOPE: DataScope | null;

    @Column()
    REMARK: string | null;

    @Column()
    UPDATED_BY: string | null;

    @Column()
    UPDATED_AT: Date;
}
