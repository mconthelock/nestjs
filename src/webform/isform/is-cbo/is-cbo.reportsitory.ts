import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { PCDETAIL } from 'src/common/Entities/swrule/table/PCDETAIL.entity';

@Injectable()
export class IsCboRepository extends BaseRepository {
    constructor(
        @InjectDataSource('mitsuConnection') private readonly ds: DataSource,
        @InjectDataSource('mitsuConnection') private readonly gpreportDs: DataSource,
    ) {
        super(ds);
    }

    async getListBringOut(vreqno: string) {
        return this.ds.query(
            `
                SELECT * FROM WEBFORM.FORM f
                JOIN WEBFORM.FLOW f2 ON f.NFRMNO = f2.NFRMNO AND f.VORGNO = f2.VORGNO AND f.CYEAR = f2.CYEAR AND f.CYEAR2 = f2.cyear2 AND f.NRUNNO = f2.NRUNNO
                JOIN WEBFORM.CR_COM_REVISE_HEAD ccrh ON f.NFRMNO = ccrh.NFRMNO AND f.VORGNO = ccrh.VORGNO AND f.CYEAR = ccrh.CYEAR AND f.CYEAR2 = ccrh.cyear2 AND f.NRUNNO = ccrh.NRUNNO
                LEFT JOIN WEBFORM.CR_COM_REVISE_DETAIL_DEVICE crd ON  f.NFRMNO = crd.NFRMNO AND f.VORGNO = crd.VORGNO AND f.CYEAR = crd.CYEAR AND f.CYEAR2 = crd.cyear2 AND f.NRUNNO = crd.NRUNNO AND crd.DNO IN ('1','2')
                LEFT JOIN WEBFORM.CR_DEVICEMST cd ON crd.DNO = cd.DNO
                WHERE (VREQNO = :1 OR VINPUTER = :1) AND CSTEPNO = '02' AND TRUNC(SYSDATE) BETWEEN TRUNC(ccrh.STARTDATE) AND TRUNC(ccrh.ENDDATE) AND f.CST != '3'
            `,
            [vreqno],
        );
    }

    async getDevice(uid?: string) {
        return this.getRepository(PCDETAIL).find({
            where: uid ? { UID_ID: uid } : {},
            order: { PC_NAME: 'ASC' },
        });
    }

    async saveLog(comname: string, empno: string) {
        return this.gpreportDs
            .createQueryBuilder()
            .insert()
            .into('GPREPORT.COM_GATE_CHECK')
            .values({
                COMNAME: comname,
                EMPNO: empno,
                DATECHECK: () => 'SYSDATE',
            })
            .execute();
    }
}
