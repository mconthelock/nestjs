import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PILINE_MATERIAL_MST } from 'src/common/Entities/workload/table/PILINE_MATERIAL_MST.entity';
import { PilineCrudRepository } from '../piline/PILINE-CRUD.repository';

@Injectable()
export class PilineMaterialMstRepository extends PilineCrudRepository<PILINE_MATERIAL_MST> {
    constructor(@InjectDataSource('workloadConnection') ds: DataSource) {
        super(ds, PILINE_MATERIAL_MST);
    }
}
