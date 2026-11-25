import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { CreatefeotDetails, CreatefeotForm } from './dto/create-fe-ot.dto';
import { FEOT_DETAILS } from 'src/common/Entities/webform/table/FEOT_DETAILS.entity';
import { UpdatefeotDto } from './dto/update-fe-ot.dto';
import { FEOT_REQUESTS } from 'src/common/Entities/webform/table/FEOT_REQUESTS.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';

@Injectable()
export class FEOTRepository extends BaseRepository {
    constructor(@InjectDataSource('webformConnection') ds: DataSource) {
        super(ds);
    }

    async createDetails(dto: CreatefeotDetails) {
        return this.getRepository(FEOT_DETAILS).save(dto);
    }

    async getDataOT(dto: {
        PLANYEAR: number;
        PLANMONTH: number;
        SEMPNO: string;
    }) {
        return this.getRepository(FEOT_DETAILS).find({
            where: {
                PLANYEAR: dto.PLANYEAR,
                PLANMONTH: dto.PLANMONTH,
                SEMPNO: dto.SEMPNO,
            },
        });
    }

    async getDataOTall(dto: { PLANYEAR: number; PLANMONTH: number }) {
        return this.getRepository(FEOT_DETAILS).find({
            where: {
                PLANYEAR: dto.PLANYEAR,
                PLANMONTH: dto.PLANMONTH,
            },
        });
    }

    async getshowdataOT() {
        return this.getRepository(FEOT_DETAILS).find();
    }

    async createOTrequest(dto: CreatefeotForm) {
        return this.getRepository(FEOT_REQUESTS).save(dto);
    }

    async remove(dto: {
        PLANYEAR: number;
        PLANMONTH: number;
        SEMPNO: string;
        WORKDATE: string;
    }) {
        return this.getRepository(FEOT_DETAILS)
            .createQueryBuilder()
            .delete()
            .from(FEOT_DETAILS)
            .where(
                `
                    PLANYEAR = :planyear
                    AND PLANMONTH = :planmonth
                    AND SEMPNO = :sempno
                    AND WORKDATE >= TO_DATE(:workdate, 'YYYY-MM-DD')
                    AND WORKDATE < TO_DATE(:workdate, 'YYYY-MM-DD') + 1
                `,
            )
            .setParameters({
                planyear: dto.PLANYEAR,
                planmonth: dto.PLANMONTH,
                sempno: dto.SEMPNO,
                workdate: dto.WORKDATE,
            })
            .execute();
    }

    async update(dto: UpdatefeotDto) {
        const { PLANYEAR, PLANMONTH, SEMPNO, OLD_WORKDATE, ...updateData } =
            dto;

        return this.getRepository(FEOT_DETAILS)
            .createQueryBuilder()
            .update(FEOT_DETAILS)
            .set(updateData)
            .where(
                `
                PLANYEAR = :planyear
                AND PLANMONTH = :planmonth
                AND SEMPNO = :sempno
                AND WORKDATE >= TO_DATE(:oldWorkdate, 'YYYY-MM-DD')
                AND WORKDATE < TO_DATE(:oldWorkdate, 'YYYY-MM-DD') + 1
            `,
            )
            .setParameters({
                planyear: PLANYEAR,
                planmonth: PLANMONTH,
                sempno: SEMPNO,
                oldWorkdate: OLD_WORKDATE,
            })
            .execute();
    }

    async findOneByKeys(dto: {
        PLANYEAR: number;
        PLANMONTH: number;
        SEMPNO: string;
        WORKDATE: string;
    }) {
        return this.getRepository(FEOT_DETAILS)
            .createQueryBuilder('feot')
            .where('feot.PLANYEAR = :planyear', { planyear: dto.PLANYEAR })
            .andWhere('feot.PLANMONTH = :planmonth', {
                planmonth: dto.PLANMONTH,
            })
            .andWhere('feot.SEMPNO = :sempno', { sempno: dto.SEMPNO })
            .andWhere(
                `   feot.WORKDATE >= TO_DATE(:workdate, 'YYYY-MM-DD')
                    AND feot.WORKDATE < TO_DATE(:workdate, 'YYYY-MM-DD') + 1`,
                { workdate: dto.WORKDATE },
            )
            .getOne();
    }

    async findOne(dto: FormDto) {
        const qb = this.manager
            .createQueryBuilder(FEOT_REQUESTS, 'req')
            .leftJoinAndSelect('req.form', 'form')
            .leftJoinAndSelect('req.formmaster', 'formmst')
            .where('req.NFRMNO = :NFRMNO', { NFRMNO: dto.NFRMNO })
            .andWhere('req.VORGNO = :VORGNO', { VORGNO: dto.VORGNO })
            .andWhere('req.CYEAR = :CYEAR', { CYEAR: dto.CYEAR })
            .andWhere('req.CYEAR2 = :CYEAR2', { CYEAR2: dto.CYEAR2 })
            .andWhere('req.NRUNNO = :NRUNNO', { NRUNNO: dto.NRUNNO });
        return qb.getOne();
    }

    async updateRequest(form: FormDto, planremark: string) {
        return this.getRepository(FEOT_REQUESTS).update(form, {
            PLANREMARK: planremark,
        });
    }
}
