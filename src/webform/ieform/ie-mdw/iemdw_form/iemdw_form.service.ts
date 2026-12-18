import { Injectable } from '@nestjs/common';
import { CreateIemdwFormDto } from './dto/create-iemdw_form.dto';
import { UpdateIemdwFormDto } from './dto/update-iemdw_form.dto';
import { IEMDWFormRepository } from './iemdw_form.repository';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { log } from 'node:console';

@Injectable()
export class IemdwFormService {
    constructor(private readonly repoform: IEMDWFormRepository) {}
    create(createIemdwFormDto: CreateIemdwFormDto) {
        return 'This action adds a new iemdwForm';
    }

    async searchMDW_SUMMON_REPORT(mon: string) {
        const reportData = await this.repoform.getMDW_SUMMON_REPORT(mon);
        return reportData;
    }

    async getdata(dto: FormDto) {
        try {
            const data = await this.repoform.findByCondition(dto);
            return data;
        } catch (error) {
            throw new Error('Get IE-MDW Form Error: ' + error.message);
        }
    }

    async searchSR_REPORT(syear: string, secs: string[]) {
        const srdata = await this.repoform.getSR_REPORT(syear);
        const nextYear = (Number(syear) + 1).toString();
        const fiscalMonths = [
            `04${syear}`,
            `05${syear}`,
            `06${syear}`,
            `07${syear}`,
            `08${syear}`,
            `09${syear}`,
            `10${syear}`,
            `11${syear}`,
            `12${syear}`,
            `01${nextYear}`,
            `02${nextYear}`,
            `03${nextYear}`,
        ];
        const dataMap = new Map<string, any>();
        for (const row of srdata) {
            const key = `${row.MDW_SEC}_${row.MDW_MON}`;
            dataMap.set(key, row);
        }
        const result = secs.map((sec) => {
            const monthsData = fiscalMonths.map((mon) => {
                const found = dataMap.get(`${sec}_${mon}`);
                return {
                    month: mon,
                    data: found || null, // ถ้าเดือนไหนไม่มีข้อมูลใน DB จะได้ null (หรือเปลี่ยนเป็นค่า 0 ก็ได้)
                };
            });

            return {
                sec: sec,
                months: monthsData,
            };
        });

        return result;
    }

    async getWrkDTBYMONTR(year: string) {
        return await this.repoform.getWrkDTBYMONTR(year);
    }

    async searchSR_REPORT_CurrentAndPrev(
        secs: string[],
        targetYear?: number,
        targetMonth?: number,
    ) {
        const now = new Date();
        const year = targetYear ?? now.getFullYear();
        const month = targetMonth ?? now.getMonth() + 1;

        const currDate = new Date(year, month - 1, 1);
        const prevDate = new Date(year, month - 2, 1);

        // สำหรับ MDW_MON -> "112026"
        const formatMMYYYY = (d: Date) =>
            `${String(d.getMonth() + 1).padStart(2, '0')}${d.getFullYear()}`;

        const targetMonths = [formatMMYYYY(prevDate), formatMMYYYY(currDate)];

        const yearStr = String(year);
        const monthStr = String(month).padStart(2, '0');

        const [srdata, comments] = await Promise.all([
            this.repoform.getSR_REPORT_ByMonths(targetMonths),
            this.repoform.getComment(yearStr, monthStr),
        ]);

        const dataMap = new Map<string, any>();
        for (const row of srdata) {
            const key = `${row.MDW_SEC}_${row.MDW_MON}`;
            dataMap.set(key, row);
        }

        const commentMap = new Map<string, { week: string; remark: string }[]>();
        for (const row of comments) {
            const secKey = String(row.DRSENDH_SECT || '').trim();
            if (!secKey) continue;
            if (!commentMap.has(secKey)) {
                commentMap.set(secKey, []);
            }
            commentMap.get(secKey)!.push({
                week: row.DRSENDH_WEEK,
                remark: row.VREMARK,
            });
        }

        return secs.map((sec) => ({
            sec,
            comments: commentMap.get(sec) || [],
            months: targetMonths.map((mon) => ({
                month: mon,
                data: dataMap.get(`${sec}_${mon}`) || null,
            })),
        }));
    }
    findAll() {
        return `This action returns all iemdwForm`;
    }

    findOne(id: number) {
        return `This action returns a #${id} iemdwForm`;
    }

    update(id: number, updateIemdwFormDto: UpdateIemdwFormDto) {
        return `This action updates a #${id} iemdwForm`;
    }

    remove(id: number) {
        return `This action removes a #${id} iemdwForm`;
    }
}
