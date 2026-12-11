import { Module } from '@nestjs/common';
import { getDataSourceToken, TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, EntityMetadata } from 'typeorm';
import workloadConfig from 'src/common/databases/workload.config';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { REP } from 'src/common/Entities/webform/table/REP.entity';
import { RNFRM } from 'src/common/Entities/webform/table/RNFRM.entity';
import { RNFRM_PART } from 'src/common/Entities/webform/table/RNFRM_PART.entity';
import { RNLIST } from 'src/common/Entities/webform/table/RNLIST.entity';
import { RNLIST_PP } from 'src/common/Entities/webform/table/RNLIST_PP.entity';
import { PILINE_CAUSE_MST } from 'src/common/Entities/workload/table/PILINE_CAUSE_MST.entity';
import { PilineCauseMstController } from './PILINE_CAUSE_MST.controller';
import { PilineCauseMstService } from './PILINE_CAUSE_MST.service';
import { PilineCauseMstRepository } from './PILINE_CAUSE_MST.repository';

@Module({
    imports: [
        TypeOrmModule.forRootAsync({
            ...workloadConfig,
            inject: [getDataSourceToken('mitsuConnection'), ...workloadConfig.inject],
            useFactory: async (mitsu: DataSource, ...args: any[]) => {
                const options = await workloadConfig.useFactory(...args);
                const rejectMetadata = new Set<EntityMetadata>();
                const include = (metadata: EntityMetadata) => {
                    if (rejectMetadata.has(metadata)) return;
                    rejectMetadata.add(metadata);
                    metadata.relations.forEach((relation) => include(relation.inverseEntityMetadata));
                };
                for (const entity of [RNFRM, RNFRM_PART, RNLIST, RNLIST_PP, FLOW, REP]) {
                    include(mitsu.getMetadata(entity));
                }
                return {
                    ...options,
                    entities: [
                        ...Object.values(options.entities ?? {}),
                        ...Array.from(rejectMetadata, (metadata) => metadata.target),
                    ],
                };
            },
        }),
        TypeOrmModule.forFeature([PILINE_CAUSE_MST], 'workloadConnection'),
    ],
    controllers: [PilineCauseMstController],
    providers: [PilineCauseMstService, PilineCauseMstRepository],
    exports: [PilineCauseMstService],
})
export class PilineCauseMstModule {}
