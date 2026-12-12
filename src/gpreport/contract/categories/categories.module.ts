import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CONTRACT_MST_TYPE } from 'src/common/Entities/gpreport/table/CONTRACT_MST_TYPE.entity';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';
import { CategoriesService } from './categories.service';
import { CategoriesController } from './categories.controller';

@Module({
    imports: [TypeOrmModule.forFeature([CONTRACT_MST_TYPE, CONTRACT_RECORD], 'mitsuConnection')],
    controllers: [CategoriesController],
    providers: [CategoriesService],
})
export class CategoriesModule {}
