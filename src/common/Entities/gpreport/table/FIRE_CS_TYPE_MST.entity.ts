import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_TYPE_MST', schema: 'GPREPORT' })
export class FireCsTypeMst {
    @PrimaryColumn()
    TYPE_ID: number;

    @Column()
    TYPE_CODE: string;

    @Column()
    TYPE_NAME: string;

    @Column()
    STATUS: string;
}
