import { ViewColumn, ViewEntity } from 'typeorm';
@ViewEntity({
    name: 'PROMOTION',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class PROMOTE {
    @ViewColumn()
    ASCYCL: string;

    @ViewColumn()
    ASECOD: string;

    @ViewColumn()
    ASEFDT: number;

    @ViewColumn()
    ASETYP: string;

    @ViewColumn()
    ASYEAR: number;

    @ViewColumn()
    SEMPPRE: string;

    @ViewColumn()
    SNAME: string;

    @ViewColumn()
    SEMPPRT: string;

    @ViewColumn()
    STNAME: string;

    @ViewColumn()
    SSECCODE: string;

    @ViewColumn()
    SSEC: string;

    @ViewColumn()
    SDEPT: string;

    @ViewColumn()
    SDEPCODE: string;

    @ViewColumn()
    SDIV: string;

    @ViewColumn()
    SDIVCODE: string;

    @ViewColumn()
    STARTDATE: Date;

    @ViewColumn()
    SPOSCODE: string;

    @ViewColumn()
    SPOSITION: string;

    @ViewColumn()
    SPOSNAME: string;

    @ViewColumn()
    BIRTHDAY: number;

    @ViewColumn()
    MEMEML: string;

    @ViewColumn()
    SEMPNO: string;

    @ViewColumn()
    OLDPOSITION: string;

    @ViewColumn()
    NEWPOSITION: string;

    @ViewColumn()
    OLDLEVEL: string;

    @ViewColumn()
    NEWLEVEL: string;

    @ViewColumn()
    OLDSALARY: string;

    @ViewColumn()
    NEWSALARY: string;

    @ViewColumn()
    OLDJOBAW: string;

    @ViewColumn()
    NEWJOBAW: string;

    @ViewColumn()
    OLDEXAW: string;

    @ViewColumn()
    NEWEXAW: string;

    @ViewColumn()
    OLDSPAW: string;

    @ViewColumn()
    NEWSPAW: string;
}
