import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryService } from './category.service';
import { CategoryController } from './category.controller';
import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';

@Module({
    imports: [TypeOrmModule.forFeature([VOICE_CATEGORIES], 'datacenterConnection')],
    controllers: [CategoryController],
    providers: [CategoryService],
})
export class CategoryModule {}
