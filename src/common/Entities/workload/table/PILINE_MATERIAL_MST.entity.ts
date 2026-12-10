import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'PILINE_MATERIAL_MST', schema: 'WORKLOAD' })
export class PILINE_MATERIAL_MST {
    @PrimaryColumn({ type: String, length: 10, primaryKeyConstraintName: 'PK_PILINE_MATERIAL_MST' })
    MAT_CODE: string;

    @Column({ type: String, length: 100 })
    MAT_NAME: string;

    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    THICKNESS: number | null;

    @Column({ type: String, length: 20, nullable: true })
    DIMENSION: string | null;

    @Column({ type: String, length: 100, nullable: true })
    VENDOR: string | null;

    @Column({ type: String, length: 100, nullable: true })
    PROTECT_SHEET: string | null;

    @Column({ type: String, length: 1, default: '1' })
    STATUS: string;
}
