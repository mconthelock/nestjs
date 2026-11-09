import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'LOSS_TARGET_MASTER', schema: 'ESCCHKSHT' })
export class LOSS_TARGET_MASTER {
    @PrimaryGeneratedColumn()
    ID: number;

    @Column({ nullable: true })
    SSEC: string;

    @Column({ nullable: true })
    REJECT_TARGER: number;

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
