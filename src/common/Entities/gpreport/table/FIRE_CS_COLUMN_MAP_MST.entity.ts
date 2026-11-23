import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_COLUMN_MAP_MST', schema: 'GPREPORT' })
export class FireCsColumnMapMst {
    @PrimaryColumn()
    TYPE_ID: number;

    @PrimaryColumn()
    EXCEL_COLUMN: string;

    @Column()
    EXPECTED_HEADER: string;

    @Column()
    ITEM_ID?: number;

    @Column()
    TARGET_FIELD?: string;

    @Column()
    REQUIRED_FLAG: string;

    @Column()
    STATUS: string;
}
