import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ITH } from 'src/common/Entities/datacenter/table/ITH.entity';
import { IthRepository } from './ith.repository';
import { IthService } from './ith.service';

@Module({
    imports: [TypeOrmModule.forFeature([ITH], 'datacenterConnection')],
    providers: [IthRepository, IthService],
    exports: [IthService],
})
export class IthModule {}
