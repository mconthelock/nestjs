import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PCDETAIL } from 'src/common/Entities/swrule/table/PCDETAIL.entity';
import { IsCboService } from './is-cbo.service';
import { IsCboController } from './is-cbo.controller';
import { IsCboRepository } from './is-cbo.reportsitory';

@Module({
    imports: [TypeOrmModule.forFeature([PCDETAIL], 'mitsuConnection')],
    controllers: [IsCboController],
    providers: [IsCboService, IsCboRepository],
})
export class IsCboModule {}
