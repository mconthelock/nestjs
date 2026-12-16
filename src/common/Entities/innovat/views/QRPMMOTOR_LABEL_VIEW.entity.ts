import { ViewColumn, ViewEntity } from 'typeorm';

@ViewEntity({ name: 'QRPMMOTOR_LABEL_VIEW', schema: 'INNOVAT' })
export class QRPMMOTOR_LABEL_VIEW {
    @ViewColumn()
    LOADLESS: string;

    @ViewColumn()
    P08TYPE: string;

    @ViewColumn()
    P08PROD: string;

    @ViewColumn()
    P08PRI: string;

    @ViewColumn()
    P08ORD: string;

    @ViewColumn()
    P08DWG: string;

    @ViewColumn()
    SERIALNO: string;

    @ViewColumn()
    P08KW: string;

    @ViewColumn()
    PMDETAIL: string;
}
