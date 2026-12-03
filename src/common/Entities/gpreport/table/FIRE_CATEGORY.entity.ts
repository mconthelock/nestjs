import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CATEGORY', schema: 'GPREPORT' })
export class FireCategory {
    @PrimaryColumn({ type: 'number' })
    ID: number;

    @Column({ type: 'varchar2' })
    DESCRIPTION: string;

    @Column({ type: 'varchar2' })
    STATUS: string;
}
