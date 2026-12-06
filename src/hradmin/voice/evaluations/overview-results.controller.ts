import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { extractVoiceAuditContext } from '../shared/voice-audit.util';
import { GetPeriodQueryDto } from './dto/evaluations.dto';
import { EvaluationsService } from './evaluations.service';

@Controller('voice/overview/results')
@UseGuards(AuthGuard('key-voice'))
export class OverviewResultsController {
    constructor(private readonly evaluationsService: EvaluationsService) {}

    @Get(':empno')
    getOverviewResult(
        @Param('empno') empno: string,
        @Query() query: GetPeriodQueryDto,
        @Req() req?: any,
    ) {
        return this.evaluationsService.getOverviewResult(
            empno,
            query.period_id,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

}
