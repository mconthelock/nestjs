import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'LOSS_TARGET_MASTER', schema: 'ESCCHKSHT' })
export class LOSS_TARGET_MASTER {
    @PrimaryGeneratedColumn()
    ID: number;

    @PrimaryColumn()
    SSEC: string;

    @Column({ nullable: true })
    FYEAR: number;

    @Column({ nullable: true })
    REJECT_TARGET: number;

    @Column({ nullable: true })
    REJECT_LOSS: number;

    @Column({ nullable: true })
    DAILY_TARGET: number;

    @Column({ nullable: true })
    DAILY_LOSS: number;

    @Column({ nullable: true })
    TROUBLE_TARGET: number;

    @Column({ nullable: true })
    TROUBLE_LOSS: number;
}
