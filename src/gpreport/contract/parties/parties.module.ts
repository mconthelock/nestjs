import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CONTRACT_MST_PARTY } from 'src/common/Entities/gpreport/table/CONTRACT_MST_PARTY.entity';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';
import { PartiesService } from './parties.service';
import { PartiesController } from './parties.controller';

@Module({
    imports: [TypeOrmModule.forFeature([CONTRACT_MST_PARTY, CONTRACT_RECORD], 'mitsuConnection')],
    controllers: [PartiesController],
    providers: [PartiesService],
})
export class PartiesModule {}
