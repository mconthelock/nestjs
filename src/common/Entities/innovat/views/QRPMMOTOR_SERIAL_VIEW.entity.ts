import { ViewColumn, ViewEntity } from 'typeorm';

@ViewEntity({ name: 'QRPMMOTOR_SERIAL_VIEW', schema: 'INNOVAT' })
export class QRPMMOTOR_SERIAL_VIEW {
    @ViewColumn()
    SCHEDULE: string;

    @ViewColumn()
    MFGBM: number;

    @ViewColumn()
    STARTASSY: number;

    @ViewColumn()
    GEN_SERIALNO: string;

    @ViewColumn()
    STYPE: string;

    @ViewColumn()
    SERIALNO: string;

    @ViewColumn()
    P08PROD: string;

    @ViewColumn()
    P08PRI: string;

    @ViewColumn()
    P08ORD: string;

    @ViewColumn()
    P08DWG: string;

    @ViewColumn()
    P08TYPE: string;

    @ViewColumn()
    P08KW: string;

    @ViewColumn()
    P08V: string;

    @ViewColumn()
    P08GROOVE: string;

    @ViewColumn()
    P08MODEL: string;

    @ViewColumn()
    P08SERIAL: string;

    @ViewColumn()
    P08REG_PLN: Date;
}
