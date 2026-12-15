import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ schema: 'GPREPORT', name: 'FIRE_FCE_CABINET_DETAIL' })
export class FireFceCabinetDetail {
    @PrimaryColumn({ type: 'number', precision: 3, scale: 0 })
    NFRMNO: number;

    @PrimaryColumn({ type: 'varchar2', length: 6 })
    VORGNO: string;

    @PrimaryColumn({ type: 'char', length: 2 })
    CYEAR: string;

    @PrimaryColumn({ type: 'char', length: 4 })
    CYEAR2: string;

    @PrimaryColumn({ type: 'number', precision: 6, scale: 0 })
    NRUNNO: number;

    @PrimaryColumn({ type: 'number', precision: 6, scale: 0 })
    DID: number;

    @Column({ type: 'varchar2', length: 100, nullable: true })
    CHECKER_NAME?: string | null;

    @Column({ type: 'date' })
    CHECK_DATE: Date;

    @Column({ type: 'varchar2', length: 200 })
    LOCATION: string;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    CLEAN_STATUS?: string | null;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    CABINET_STATUS?: string | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    HOSE_25?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    HOSE_15?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    NOZZLE?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    F_WRENCH?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    Y_SPLITTER?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    TOOL_SET?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    STRETCHER?: number | null;

    @Column({ type: 'number', precision: 1, scale: 0, nullable: true })
    FLASHLIGHT?: number | null;

    @Column({ type: 'number', precision: 6, scale: 0, nullable: true })
    BRIGHT_SUIT_QTY?: number | null;

    @Column({ type: 'number', precision: 6, scale: 0, nullable: true })
    NAVY_SUIT_QTY?: number | null;

    @Column({ type: 'number', precision: 6, scale: 0, nullable: true })
    HELMET_QTY?: number | null;

    @Column({ type: 'number', precision: 6, scale: 0, nullable: true })
    BOOTS_QTY?: number | null;

    @Column({ type: 'number', precision: 6, scale: 0, nullable: true })
    GLOVES_QTY?: number | null;

    @Column({ type: 'varchar2', length: 500, nullable: true })
    REMARK?: string | null;
}
