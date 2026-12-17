import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { UsersModule } from 'src/amec/users/users.module';

import { UniformService } from './uniform.service';
import { UniformController } from './uniform.controller';
import { AnnualUniformRepository } from './annual.repository';
import { UniformTransactionRepository } from './transaction.repository';
import { UniformCategoryRepository } from './category.repository';

import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_CATEGORY } from 'src/common/Entities/gpreport/table/UNIFORM_CATEGORY.entity';
import { UNIFORM_GROUP } from 'src/common/Entities/gpreport/table/UNIFORM_GROUP.entity';
import { UNIFORM_RIGHT } from 'src/common/Entities/gpreport/table/UNIFORM_RIGHT.entity';
import { UNIFORM_TRANSACTION } from 'src/common/Entities/gpreport/table/UNIFORM_TRANSACTION.entity';
import { UniformCalendar } from 'src/common/Entities/gpreport/table/UNIFORM_CALENDAR.entity';
import { AnnualUniform } from 'src/common/Entities/gpreport/table/UNIFORM_ANNUAL.entity';
import { AnnualUniformDetail } from 'src/common/Entities/gpreport/table/UNIFORM_ANNUAL_DETAIL.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { GPUNF_TYPE } from 'src/common/Entities/webform/table/GPUNF_TYPE.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                UNIFORM,
                UNIFORM_CATEGORY,
                UNIFORM_GROUP,
                UNIFORM_RIGHT,
                UNIFORM_TRANSACTION,
                AnnualUniform,
                AnnualUniformDetail,
                UniformCalendar,
                GPUNF_FORM,
                GPUNF_TYPE,
            ],
            'mitsuConnection',
        ),
        UsersModule,
    ],
    controllers: [UniformController],
    providers: [
        UniformService,
        AnnualUniformRepository,
        UniformTransactionRepository,
        UniformCategoryRepository,
    ],
    exports: [UniformTransactionRepository],
})
export class UniformModule {}
