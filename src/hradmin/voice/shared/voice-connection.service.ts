import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { VOICE_EVALUATION_PERIODS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_PERIODS.entity';
import { DatabaseService } from 'src/hradmin/shared/database.service';

@Injectable()
export class VoiceConnectionService {
    constructor(private readonly dbService: DatabaseService) {}

    async withConnection<T>(
        credentials: string,
        entities: any[],
        fn: (ds: DataSource) => Promise<T>,
    ): Promise<T> {
        return this.dbService.withConnection(
            credentials,
            ({ hrAdminDataSource }) => fn(hrAdminDataSource),
            entities,
        );
    }

    async ensurePeriodExists(
        ds: DataSource,
        periodId: number,
    ): Promise<VOICE_EVALUATION_PERIODS> {
        const period = await ds.getRepository(VOICE_EVALUATION_PERIODS).findOne({
            where: { PERIOD_ID: periodId },
        });
        if (!period) {
            throw new NotFoundException(`Evaluation period ${periodId} not found`);
        }
        return period;
    }
}
