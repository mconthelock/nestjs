import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { GitlabController } from './gitlab.controller';
import { GitlabService } from './gitlab.service';

@Module({
    imports: [HttpModule],
    controllers: [GitlabController],
    providers: [GitlabService],
    exports: [GitlabService],
})
export class GitlabModule {}
