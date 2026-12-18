import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { LOSS_TARGET_MASTER } from 'src/common/Entities/escs/table/LOSS_TARGET_MASTER.entity';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';
import { GetRejectNoDto } from './dto/get-reject-no.dto';
import { GetRejectDetailDto } from './dto/get-reject-detail.dto';
import { GetDailyDetailDto } from './dto/get-daily-detail.dto';
import { PIN_LAYOUT } from 'src/common/Entities/escs/table/PIN_LAYOUT.entity';
import { SavePinLayoutDto } from './dto/save-pin-layout.dto';

@Injectable()
export class QcTargetRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    // ltm.* รวม FYEAR อยู่แล้ว; ไม่ส่ง fyear = คืนทุกปี
    async find(fyear?: number) {
        const hasYear = fyear !== undefined;
        return this.manager.query(
            `
            SELECT ltm.*, ps.SSEC AS SEC_NAME
            FROM ESCCHKSHT.LOSS_TARGET_MASTER ltm
            LEFT JOIN AMEC.PSECTION ps ON ltm.SSEC = ps.SSECCODE
            ${hasYear ? 'WHERE ltm.FYEAR = :1' : ''}
        `,
            hasYear ? [fyear] : [],
        );
    }

    // หาแถวที่ SSEC + FYEAR ซ้ำ (excludeId = ข้ามแถวตัวเองตอน update)
    findBySsecAndYear(ssec: string, fyear: number, excludeId?: number) {
        const qb = this.getRepository(LOSS_TARGET_MASTER)
            .createQueryBuilder('m')
            .where('m.SSEC = :ssec AND m.FYEAR = :fyear', { ssec, fyear });
        if (excludeId !== undefined) qb.andWhere('m.ID != :excludeId', { excludeId });
        return qb.getOne();
    }

    save(dto: SaveQcTargetDto) {
        return this.getRepository(LOSS_TARGET_MASTER).save(dto);
    }

    delete(id: number) {
        return this.getRepository(LOSS_TARGET_MASTER).delete({ ID: id });
    }

    getPinLayout() {
        return this.getRepository(PIN_LAYOUT).find();
    }

    // save() จะเช็ค NAME ก่อน: มีอยู่แล้ว = UPDATE, ยังไม่มี = INSERT
    savePinLayout(dto: SavePinLayoutDto) {
        return this.getRepository(PIN_LAYOUT).save(dto);
    }

    deletePinLayout(name: string) {
        return this.getRepository(PIN_LAYOUT).delete({ NAME: name });
    }

    // period = เดือน 4 ของปีตั้งต้น ถึง เดือน 3 ของปีถัดไป
    // ถ้าไม่ส่ง year มา จะใช้ period ของวันปัจจุบัน (ม.ค.-มี.ค. นับเป็นปีก่อนหน้า)
    private getPeriodRange(year?: number): [string, string] {
        const now = new Date();
        const y = year ?? (now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1);
        return [`${y}-04`, `${y + 1}-03`];
    }

    // getRejectNo(dto: GetRejectNoDto) {
    //     return this.manager.query(
    //         `
    //         SELECT SEC, RES_SECCODE, COUNT(*) AS TOTAL_CASE, SUM(QTY) AS TOTAL_QTY, SUM(SLOSS) AS TOTAL_LOSS, TO_CHAR(DREQDATE, 'YYYY-MM') AS PERIOD
    //         FROM WEBFORM.VIEW_RN_REPORT
    //         WHERE TO_CHAR(DREQDATE, 'YYYY-MM') BETWEEN :1 AND :2
    //         AND STATUS != 'R'
    //         AND WASTE LIKE '%Scrap%'
    //         GROUP BY SEC, TO_CHAR(DREQDATE, 'YYYY-MM'), RES_SECCODE
    //         ORDER BY MAX(DREQDATE) DESC
    //     `,
    //         this.getPeriodRange(dto.year),
    //     );
    // }

    getRejectNo(dto: GetRejectNoDto) {
        return this.manager.query(
            `
            SELECT
                REJECT_GROUP,
                SECCODE,
                SEC,
                PERIOD,
                SUM(CASE WHEN WASTE LIKE '%Scrap%' THEN 1 ELSE 0 END) AS TOTAL_CASE,
                NVL(SUM(CASE WHEN UPPER(NVL(TYPENAME, ' ')) NOT IN ('TRIAL', 'FIRST PRODUCTION') THEN QTY END), 0) AS TOTAL_QTY,
                NVL(SUM(CASE WHEN WASTE LIKE '%Scrap%' AND UPPER(NVL(TYPENAME, ' ')) NOT IN ('TRIAL', 'FIRST PRODUCTION') THEN SLOSS END), 0) AS TOTAL_LOSS
            FROM
                (
                SELECT
                    REJECT_GROUP,
                    CASE WHEN REJECT_GROUP = 'UNMATCHED' THEN RES_SECCODE END AS SECCODE,
                    CASE WHEN REJECT_GROUP = 'UNMATCHED' THEN SEC END AS SEC,
                    PERIOD, TYPENAME, WASTE, QTY, SLOSS
                FROM
                    (
                    SELECT
                        CASE
                            WHEN UPPER(PRONG) IN ('PI LINE', 'PILINE') THEN 'PI'
                            WHEN UPPER(TYPENAME) = 'PM PROJECT' THEN 'PM'
                            WHEN UPPER(PRONG) = 'DOOR MOTOR ASSEMBLY' THEN 'DM'
                            WHEN UPPER(TYPENAME) = 'MELT' THEN 'MELT'
                            WHEN UPPER(TYPENAME) = 'OTHER' THEN 'ET'
                            WHEN UPPER(TYPENAME) = 'PCB PROJECT' THEN 'PCB'
                            WHEN UPPER(CAUSE) = 'TDM' THEN 'Tools broken'
                            ELSE 'UNMATCHED'
                        END AS REJECT_GROUP,
                        RES_SECCODE,
                        SEC,
                        TO_CHAR(DREQDATE, 'YYYY-MM') AS PERIOD,
                        TYPENAME, WASTE, QTY, SLOSS
                    FROM
                        WEBFORM.VIEW_RN_REPORT
                    WHERE
                        DREQDATE >= TO_DATE(:1 || '-01', 'YYYY-MM-DD')
                        AND DREQDATE < ADD_MONTHS(TO_DATE(:2 || '-01', 'YYYY-MM-DD'), 1)
                        AND STATUS != 'R'
                    )
                )
            GROUP BY
                REJECT_GROUP,
                SECCODE,
                SEC,
                PERIOD
            ORDER BY
                REJECT_GROUP,
                SECCODE,
                PERIOD
        `,
            this.getPeriodRange(dto.year),
        );
    }

    // FYEAR ใน view เป็น string; ไม่ส่ง year = ปีของ period ปัจจุบัน
    getRejectList(dto: GetRejectNoDto) {
        const [start] = this.getPeriodRange(dto.year);
        return this.manager.query(`SELECT * FROM WEBFORM.VIEW_QC_BOARDING_RN WHERE FYEAR = :1`, [start.slice(0, 4)]);
    }

    getRejectDetail(dto: GetRejectDetailDto) {
        return this.manager.query(
            `
            SELECT *
            FROM WEBFORM.VIEW_RN_REPORT
            WHERE TO_CHAR(DREQDATE, 'YYYY-MM') BETWEEN :1 AND :2
            AND STATUS != 'R'
            AND WASTE LIKE '%Scrap%'
            AND RES_SECCODE = :3
            ORDER BY DREQDATE DESC
        `,
            [...this.getPeriodRange(dto.year), dto.resSecCode],
        );
    }

    // ทั้ง period (เม.ย. - มี.ค.) ไม่รวม CST = 3
    getDailyList(dto: GetRejectNoDto) {
        const [start] = this.getPeriodRange(dto.year);
        const y = Number(start.slice(0, 4));
        return this.manager.query(
            `
            SELECT *
            FROM WEBFORM.VIEW_EDR_REPORT
            WHERE DREQDATE >= TO_DATE(:1 || '-04-01', 'YYYY-MM-DD')
            AND DREQDATE < TO_DATE(:2 || '-04-01', 'YYYY-MM-DD')
            AND CST != 3
        `,
            [y, y + 1],
        );
    }

    // ทั้ง period (เม.ย. - มี.ค.) ตาม DATEISSUE
    getTroubleList(dto: GetRejectNoDto) {
        const [start] = this.getPeriodRange(dto.year);
        const y = Number(start.slice(0, 4));
        return this.manager.query(
            `
            SELECT *
            FROM ESCCHKSHT.TRRECORD
            WHERE DATEISSUE >= TO_DATE(:1 || '-04-01', 'YYYY-MM-DD')
            AND DATEISSUE < TO_DATE(:2 || '-04-01', 'YYYY-MM-DD')
        `,
            [y, y + 1],
        );
    }

    getDailyDetail(dto: GetDailyDetailDto) {
        return this.manager.query(
            `
            SELECT *
            FROM WEBFORM.VIEW_EDR_REPORT
            WHERE TO_CHAR(DREQDATE, 'YYYY-MM') BETWEEN :1 AND :2
            AND CST != 3
            AND SSECCODE = :3
            ORDER BY DREQDATE DESC
        `,
            [...this.getPeriodRange(dto.year), dto.sSecCode],
        );
    }

    getDailyNo(dto: GetRejectNoDto) {
        // ISSUE_DATE ใน view เป็น string 'DD/MM/YYYY'
        return this.manager.query(
            `
            SELECT TO_CHAR(TO_DATE(ISSUE_DATE, 'DD/MM/YYYY'), 'YYYY-MM') AS PERIOD, SSEC, SUM(QTY) AS TOTAL_QTY
            FROM WEBFORM.VIEW_EDR_REPORT
            WHERE TO_CHAR(TO_DATE(ISSUE_DATE, 'DD/MM/YYYY'), 'YYYY-MM') BETWEEN :1 AND :2
            AND CST != 3
            GROUP BY TO_CHAR(TO_DATE(ISSUE_DATE, 'DD/MM/YYYY'), 'YYYY-MM'), SSEC
            ORDER BY PERIOD
        `,
            this.getPeriodRange(dto.year),
        );
    }
}
