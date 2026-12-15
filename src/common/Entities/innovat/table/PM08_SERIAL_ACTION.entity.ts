import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'PM08_SERIAL_ACTION', schema: 'INNOVAT' })
export class PM08_SERIAL_ACTION {
    @PrimaryColumn()
    PROD: string;

    @PrimaryColumn()
    PRI: string;

    @PrimaryColumn()
    ORD: string;

    @PrimaryColumn()
    SERIAL: string;

    @PrimaryColumn()
    PRINTDATE: Date;

    @PrimaryColumn()
    USER_PRINT: string;

    @PrimaryColumn()
    ITEM: string;
}
