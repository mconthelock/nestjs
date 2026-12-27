import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PisService } from './pis.service';
import { PisController } from './pis.controller';
import { PrintedService } from './printed/printed.service';
import { PisDailyReportService } from './printed/pis-daily-report.service';
import { FileLoggerModule } from 'src/common/services/file-logger/file-logger.module';
import { MailModule } from 'src/common/services/mail/mail.module';
import { RedisModule } from 'src/common/redis/redis.module';

import { PisFiles } from 'src/common/Entities/workload/table/pis-files.entity';
import { PisPages } from 'src/common/Entities/workload/table/pis-pages.entity';
import { PisRepository } from './printed/pis.repository';
import { M008KP } from 'src/common/Entities/datacenter/table/M008KP.entity';

@Module({
    imports: [
        FileLoggerModule,
        MailModule,
        RedisModule,
        TypeOrmModule.forFeature([PisFiles, PisPages], 'mitsuConnection'),
        TypeOrmModule.forFeature([M008KP], 'datacenterConnection'),
    ],
    controllers: [PisController],
    providers: [PisService, PrintedService, PisDailyReportService, PisRepository],
})
export class PisModule {}
