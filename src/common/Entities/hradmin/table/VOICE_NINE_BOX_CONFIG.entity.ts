import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({
    name: 'VOICE_NINE_BOX_CONFIG',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_NINE_BOX_CONFIG {
    @PrimaryColumn()
    BOX_GROUP: number;

    @Column()
    GRID_ROW: number;

    @Column()
    GRID_COL: number;

    @Column()
    POTENTIAL_LEVEL: string;

    @Column()
    PERFORMANCE_LEVEL: string;

    @Column()
    MIN_POTENTIAL_PCT: number;

    @Column()
    MAX_POTENTIAL_PCT: number;

    @Column()
    MIN_PERFORMANCE_SCORE: number;

    @Column()
    MAX_PERFORMANCE_SCORE: number;

    @Column()
    ACTION_TEXT: string;

    @Column({ nullable: true })
    TAG_NAME: string;

    @Column()
    IS_STAR: number;

    @Column()
    CHART_COLOR: string;
}
