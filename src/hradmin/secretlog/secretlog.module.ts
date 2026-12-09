import { Module } from '@nestjs/common';
import { SecretlogService } from './secretlog.service';
import { SecretlogController } from './secretlog.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Secretlog } from '../../common/Entities/hradmin/table/SECRETLOG.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Secretlog], 'datacenterConnection')],
    controllers: [SecretlogController],
    providers: [SecretlogService],
})
export class SecretlogModule {}
