import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { IEMDW_FORM } from 'src/common/Entities/webform/table/IEMDW_FORM.entity';

@Injectable()
export class IEMDWFormRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') private ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    async findByCondition(con: FormDto) {
        return this.getRepository(IEMDW_FORM).find({
            where: { ...con },
            relations: {
                FORM: {
                    flow: true,
                },
            },
        });
    }

    async getMDW_SUMMON_REPORT(month: string) {
        try {
            // หมายเหตุ: สัญลักษณ์ Parameter ขึ้นอยู่กับ Database ที่คุณใช้
            // - หากเป็น Oracle (มักจะใช้คู่กับ @DBLINK): ให้ใช้ :1
            // - หากเป็น SQL Server: ให้ใช้ @0
            // - หากเป็น MySQL: ให้ใช้ ?
            // - หากเป็น PostgreSQL: ให้ใช้ $1

            const sql = `SELECT * FROM MDW_SUMMON_REPORT@MITSU WHERE MDW_MON = :1`;

            // ส่งตัวแปร month เข้าไปใน Array เป็น Parameter ตัวที่ 1
            const result = await this.ds.query(sql, [month]);

            return result;
        } catch (error) {
            console.error('Error fetching MDW_SUMMON_REPORT:', error);
            throw error;
        }
    }

    async getSR_REPORT(year: string) {
        try {
            const nextYear = (Number(year) + 1).toString();
            const startMon = `04${year}`; // เช่น 042026
            const endMon = `03${nextYear}`; // เช่น 032027
            const params = [startMon, endMon];

            const sql = `
            SELECT MDW_MON, MDW_SEC, MDW_TMH, MDW_TMH_LT, MDW_TMH_LT_OT, MDW_TMH_LT_OT_IN,
                   MDW_TOTOT_DI_HR, MDW_TOTLT_DI_HR, MDW_NWT, MDW_AWT,
                   MDW_TSSCANID, MDW_TOPCOAT, MDW_MFGTRIAL, MDW_IEACCEPT, MDW_MFGADJUST
            FROM MDW_SUMMON_REPORT@MITSU
            WHERE TO_DATE(MDW_MON, 'MMYYYY') BETWEEN TO_DATE(:1, 'MMYYYY') AND TO_DATE(:2, 'MMYYYY')
        `;

            const result = await this.ds.query(sql, [startMon, endMon]);

            return result;
        } catch (error) {
            console.error('Error fetching SR_REPORT:', error);
            throw error;
        }
    }

    async getSR_REPORT_ByMonths(months: string[]) {
        const sql = `
            SELECT MDW_MON, MDW_SEC, MDW_TMH, MDW_TMH_LT, MDW_TMH_LT_OT, MDW_TMH_LT_OT_IN,
                   MDW_TOTOT_DI_HR, MDW_TOTLT_DI_HR, MDW_NWT, MDW_AWT,
                   MDW_TSSCANID, MDW_TOPCOAT, MDW_MFGTRIAL, MDW_IEACCEPT, MDW_MFGADJUST
            FROM MDW_SUMMON_REPORT@MITSU
            WHERE MDW_MON IN (:1, :2)`;
        return await this.ds.query(sql, months);
    }

    async getWrkDTBYMONTR(fiscalYear: number | string) {
        try {
            const year = Number(fiscalYear);
            const startDate = `${year}0401`;
            const endDate = `${year + 1}0331`;
            const sql = `
            SELECT COUNT(*) AS CNT, SUBSTR(MASDATE_DATE, 1, 6) AS MON
            FROM DRMASDATE@MITSU
            WHERE MASDATE_HOLIDAY = '0'
              AND MASDATE_DATE >= :1
              AND MASDATE_DATE <= :2
            GROUP BY SUBSTR(MASDATE_DATE, 1, 6)
            ORDER BY MON
        `;
            const result = await this.ds.query(sql, [startDate, endDate]);
            return result; // [{ CNT: 20, MON: '202604' }, ...]
        } catch (error) {
            console.error('Error fetching Work date by fiscal year:', error);
            throw error;
        }
    }

    async getComment(year: string, month: string) {
        try {
            const sql = `
            SELECT F.VREMARK, H.*
            FROM WEBFORM.FLOW@MITSU F
            INNER JOIN DRSENDWF_HEAD@MITSU H
                ON H.DRSENDH_ID LIKE F.CYEAR2 || '%'
               AND H.DRSENDH_FRMNO = F.NRUNNO
              WHERE F.NFRMNO = '2'
              AND F.VORGNO = '050401'
              AND F.CYEAR = '12'
              AND F.CSTEPNO = '06'
              AND H.DRSENDH_YEAR = :1
              AND H.DRSENDH_MONTH = :2
              AND F.VREMARK IS NOT NULL ORDER BY TO_NUMBER(H.DRSENDH_WEEK) ASC
        `;
            // 👇 แสดง SQL ที่แทนค่าจริงแล้ว ก๊อปไปรันเทสต์ได้เลย
            const debugSql = sql.replace(':1', `'${year}'`).replace(':2', `'${month}'`);
            console.log('=== getComment SQL ===\n', debugSql);
            const res = await this.ds.query(sql, [year, month]);
            console.log('=== getComment result count ===', res.length);
            return res;
        } catch (error) {
            console.error('Error fetching Comment:', error);
            throw error;
        }
    }
}
