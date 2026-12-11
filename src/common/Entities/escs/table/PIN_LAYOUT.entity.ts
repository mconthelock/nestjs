import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'PIN_LAYOUT', schema: 'ESCCHKSHT' })
export class PIN_LAYOUT {
    @PrimaryColumn()
    NAME: string;

    @Column()
    X: number;

    @Column()
    Y: number;

    @Column()
    Z: number;
}
