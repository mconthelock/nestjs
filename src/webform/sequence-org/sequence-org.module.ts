import { Module } from '@nestjs/common';
import { SequenceOrgService } from './sequence-org.service';
import { SequenceOrgController } from './sequence-org.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SEQUENCEORG } from 'src/common/Entities/webform/table/SEQUENCEORG.entity';
import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';
import { SequenceOrgRepository } from './sequence-org.repository';

@Module({
    imports: [
        TypeOrmModule.forFeature([SEQUENCEORG, AMECUSERALL], 'mitsuConnection'),
    ],
    controllers: [SequenceOrgController],
    providers: [SequenceOrgService, SequenceOrgRepository],
    exports: [SequenceOrgService],
})
export class SequenceOrgModule {}
