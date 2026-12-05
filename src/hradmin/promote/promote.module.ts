import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PromoteService } from './promote.service';
import { PromoteController } from './promote.controller';
import { MasterkeyModule } from '../masterkey/masterkey.module';
import { DatabaseService } from '../shared/database.service';
import { JobpromoteController } from './jobpromote.controller';
import { MailModule } from 'src/common/services/mail/mail.module';
import { Masterkey } from '../../common/Entities/hradmin/table/MASTERKEY.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([Masterkey], 'datacenterConnection'),
        MasterkeyModule,
        MailModule,
    ],
    controllers: [PromoteController, JobpromoteController],
    providers: [PromoteService, DatabaseService],
})
export class PromoteModule {}
