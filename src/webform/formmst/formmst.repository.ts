import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { getSafeFields } from 'src/common/utils/Fields.utils';

import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORMMST_GROUP } from 'src/common/Entities/webform/table/FORMMST_GROUP.entity';
import { USRAUTH } from 'src/common/Entities/webform/table/USRAUTH.entity';
import { STEPMST } from 'src/common/Entities/webform/table/STEPMST.entity';

import { FiltersDto } from 'src/common/dto/filter.dto';
import { SearchFormmstDto } from './dto/searchFormmst.dto';
import { CreateFormmstDto } from './dto/create-formmst.dto';
import { UpdateFormmstDto } from './dto/update-formmst.dto';
import { CreateFormmstGroupDto } from './dto/create-formmst-group.dto';
import { UpdateFormmstGroupDto } from './dto/update-formmst-group.dto';

@Injectable()
export class FormmstRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    private formmst = this.manager.connection
        .getMetadata(FORMMST)
        .columns.map((c) => c.propertyName);
    private allowFields = [...this.formmst];

    findAll() {
        return this.manager
            .createQueryBuilder(FORMMST, 'FORMMST')
            .leftJoinAndSelect('FORMMST.formmstGroup', 'FORMMST_GROUP')
            .getMany();
    }

    findOne(dto: SearchFormmstDto) {
        return this.getRepository(FORMMST).findOne({
            where: dto,
        });
    }

    findByVaname(vaname: string) {
        return this.getRepository(FORMMST).findOneBy({
            VANAME: vaname,
        });
    }

    findByVanameAll(vaname: string) {
        return this.getRepository(FORMMST).findBy({
            VANAME: vaname,
        });
    }

    getFormmstById(NNO: number, VORGNO: string, CYEAR: string) {
        return this.getRepository(FORMMST).findOne({
            where: { NNO, VORGNO, CYEAR },
        });
    }

    async search(dto: FiltersDto) {
        const qb = this.manager.createQueryBuilder(FORMMST, 'F');
        this.applyFilters(qb, 'F', dto, ['NNO', 'VORGNO', 'CYEAR', 'VANAME']);
        return qb.getMany();
    }

    async getFormmst(searchDto: SearchFormmstDto) {
        const { NNO, VORGNO, CYEAR, VANAME, fields = [] } = searchDto;
        const query = this.manager.createQueryBuilder(FORMMST, 'A');

        if (NNO) query.andWhere('A.NNO = :NNO', { NNO });
        if (VORGNO) query.andWhere('A.VORGNO = :VORGNO', { VORGNO });
        if (CYEAR) query.andWhere('A.CYEAR = :CYEAR', { CYEAR });
        if (VANAME) query.andWhere('A.VANAME = :VANAME', { VANAME });

        let select = [];
        if (fields.length > 0) {
            select = getSafeFields(fields, this.allowFields);
        } else {
            select = this.allowFields;
        }
        query.select([]); // ล้าง select เดิมก่อน
        select.forEach((f) => {
            query.addSelect(`A.${f}`, f);
        });
        return query.getRawMany();
    }

    createFormMaster(data: CreateFormmstDto) {
        return this.getRepository(FORMMST).save(data);
    }

    updateFormMaster(
        data: UpdateFormmstDto,
        query: { NNO: number; VORGNO: string; CYEAR: string },
    ) {
        return this.getRepository(FORMMST).update(query, data);
    }

    // Form Group section
    async findAllGroup() {
        return this.manager.createQueryBuilder(FORMMST_GROUP, 'FORMMST_GROUP').getMany();
    }

    async createGroup(data: CreateFormmstGroupDto) {
        return this.getRepository(FORMMST_GROUP).save(data);
    }

    async updateGroup(name: string, query: { VGROUPORG: string; VGROUP: string }) {
        return this.getRepository(FORMMST_GROUP).update(query, {
            VGROUPNAME: name,
        });
    }

    // Form Auth section
    async findAuth(NFRMNO: number, VORGNO: string, CYEAR: string, VEMPNO?: string) {
        return this.getRepository(USRAUTH).find({
            where: { NFRMNO, VORGNO, CYEAR, ...(VEMPNO && { VEMPNO }) },
        });
    }

    async createAuth(authData: any) {
        return this.getRepository(USRAUTH).save(authData);
    }

    async updateAuth(
        authData: string,
        query: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            VEMPNO: string;
        },
    ) {
        const { NFRMNO, VORGNO, CYEAR, VEMPNO } = query;
        return this.getRepository(USRAUTH).update(
            { NFRMNO, VORGNO, CYEAR, VEMPNO },
            { CAUTHNO: authData },
        );
    }

    async findAllStep() {
        return await this.getRepository(STEPMST).find();
    }
}
