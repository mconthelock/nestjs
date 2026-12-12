import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';
import { CONTRACT_ATTACHMENTS } from 'src/common/Entities/gpreport/table/CONTRACT_ATTACHMENTS.entity';
import { CONTRACT_RUNNING } from 'src/common/Entities/gpreport/table/CONTRACT_RUNNING.entity';
import { CONTRACT_AUDIT_LOG } from 'src/common/Entities/gpreport/table/CONTRACT_AUDIT_LOG.entity';
import { CONTRACT_MST_PARTY } from 'src/common/Entities/gpreport/table/CONTRACT_MST_PARTY.entity';
import { CONTRACT_MST_TYPE } from 'src/common/Entities/gpreport/table/CONTRACT_MST_TYPE.entity';
import { CONTRACT_MST_ROLE } from 'src/common/Entities/gpreport/table/CONTRACT_MST_ROLE.entity';
import { RecordsService } from './records.service';
import { RecordsController } from './records.controller';
import { ContractRecordsRepository } from './records.repository';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                CONTRACT_RECORD,
                CONTRACT_ATTACHMENTS,
                CONTRACT_RUNNING,
                CONTRACT_AUDIT_LOG,
                CONTRACT_MST_PARTY,
                CONTRACT_MST_TYPE,
                CONTRACT_MST_ROLE,
            ],
            'mitsuConnection',
        ),
    ],
    controllers: [RecordsController],
    providers: [RecordsService, ContractRecordsRepository],
    exports: [RecordsService, ContractRecordsRepository],
})
export class RecordsModule {}
