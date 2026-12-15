import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'PM08_SERIAL_NO', schema: 'INNOVAT' })
export class PM08_SERIAL_NO {
    @PrimaryColumn()
    PROD: string;

    @PrimaryColumn()
    PRI: string;

    @PrimaryColumn()
    ORD: string;

    @Column()
    SERIALNO: string;

    @Column()
    DATE_CREATE: Date;

    @Column()
    USER_CREATE: string;

    @Column()
    PRINT_QTY: number;

    @Column()
    STATUS: number;

    @Column()
    ITEM: string;

    @Column()
    TTYPE: string;
}
