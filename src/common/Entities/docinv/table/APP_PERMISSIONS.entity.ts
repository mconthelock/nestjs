import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'APP_PERMISSIONS', schema: 'DOCINV', database: 'docinv' })
export class APP_PERMISSIONS {
    @PrimaryColumn()
    PROGRAM: number;

    @PrimaryColumn()
    PERM_KEY: string;

    @Column()
    MODULE: string;

    @Column()
    DESCRIPTION: string | null;

    @Column()
    STATUS: number;

    @Column()
    UPDATED_BY: string | null;

    @Column()
    UPDATED_AT: Date;
}
