import {
    Column,
    Entity,
    PrimaryColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity({
    name: 'PO_RECEIVING_SYNC_WATERMARKS',
    schema: 'PURSYS',
    database: 'pursys',
})
export class PoReceivingSyncWatermark {
    @PrimaryColumn({ name: 'SOURCE_SYSTEM', type: 'varchar', length: 30 })
    SOURCE_SYSTEM: string;

    @Column({
        name: 'LAST_CURSOR',
        type: 'varchar',
        length: 100,
        nullable: true,
    })
    LAST_CURSOR: string | null;

    @Column({ name: 'LAST_SYNCED_AT', type: 'timestamp', nullable: true })
    LAST_SYNCED_AT: Date | null;

    @Column({
        name: 'LAST_STATUS',
        type: 'varchar',
        length: 30,
        default: 'IDLE',
    })
    LAST_STATUS: string;

    @Column({ name: 'LAST_ERROR', type: 'text', nullable: true })
    LAST_ERROR: string | null;

    @Column({ name: 'LAST_SYNCED_COUNT', type: 'int', default: 0 })
    LAST_SYNCED_COUNT: number;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;
}
