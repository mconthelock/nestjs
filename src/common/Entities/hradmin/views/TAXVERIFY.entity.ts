import { ViewColumn, ViewEntity } from 'typeorm';
@ViewEntity({
    name: 'TAXVERIFY',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class TAXVERIFY {
    @ViewColumn()
    EMPNO: string;

    @ViewColumn()
    SEMPNO: string;

    @ViewColumn()
    PSNIDN: string;

    @ViewColumn()
    SEMPPRE: string;

    @ViewColumn()
    SNAME: string;

    @ViewColumn()
    SEMPPRT: string;

    @ViewColumn()
    BIRTHDAY: number;

    @ViewColumn()
    STNAME: string;

    @ViewColumn()
    SSECCODE: string;

    @ViewColumn()
    SSEC: string;

    @ViewColumn()
    SDEPCODE: string;

    @ViewColumn()
    SDEPT: string;

    @ViewColumn()
    SDIVCODE: string;

    @ViewColumn()
    SDIV: string;

    @ViewColumn()
    SRECMAIL: string;

    @ViewColumn()
    MEMEML: string;

    @ViewColumn()
    MELGIT: string;

    @ViewColumn()
    SPOSCODE: string;

    @ViewColumn()
    SPOSITION: string;

    @ViewColumn()
    SPOSNAME: string;

    @ViewColumn()
    CLEVEL: string;

    @ViewColumn()
    STARTDATE: Date;

    @ViewColumn()
    CSTATUS: string;

    @ViewColumn()
    EMPSEX: string;

    @ViewColumn()
    PSNBDT: string;

    @ViewColumn()
    EMPADDR: string;

    @ViewColumn()
    TWIEMPCOD: string;

    @ViewColumn()
    TWIEMPTAX: string;

    @ViewColumn()
    TWIYEAR: number;

    @ViewColumn()
    TWISTART: number;

    @ViewColumn()
    TWIEND: number;

    @ViewColumn()
    TWIINCOME: string;

    @ViewColumn()
    TWITAX: string;

    @ViewColumn()
    TWIPVF: string;

    @ViewColumn()
    TWISSO: string;

    @ViewColumn()
    TWIADDINCOME: string;

    @ViewColumn()
    TWIADDTAX: string;

    @ViewColumn()
    TWINAME: string;

    @ViewColumn()
    TWITYPE: string;

    @ViewColumn()
    TWIADDUSER: string;

    @ViewColumn()
    TWIADDUPDATE: Date;

    @ViewColumn()
    SEQINDEX: number;
}
