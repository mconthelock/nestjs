import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Masterkey } from '../../common/Entities/hradmin/table/MASTERKEY.entity';
import { DatabaseService } from './database.service';

@Module({
    imports: [TypeOrmModule.forFeature([Masterkey], 'datacenterConnection')],
    providers: [DatabaseService],
    exports: [DatabaseService],
})
export class HrAdminSharedModule {}
