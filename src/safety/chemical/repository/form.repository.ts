import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource, DeepPartial } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { STY_CHEMICAL_FORM } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_FORM.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';

@Injectable()
export class FormRepository extends BaseRepository {
    constructor(@InjectDataSource('gpreportConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    create(data: DeepPartial<STY_CHEMICAL_FORM>) {
        return this.getRepository(STY_CHEMICAL_FORM).save(data);
    }

    findOneByForm(form: FormDto) {
        return this.getRepository(STY_CHEMICAL_FORM).findOne({
            where: form,
            relations: {
                MASTER: true,
                FILES: true,
                PACKING_UNIT_DETAIL: true,
                PACKING_MATERIAL_DETAIL: true,
                PACKING_TYPE_DETAIL: true,
                CLASS_DETAIL: true,
                CARCINOGENS_TYPE_DETAIL: true,
            },
        });
    }
}
