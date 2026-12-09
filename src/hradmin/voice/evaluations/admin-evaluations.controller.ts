import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { extractVoiceAuditContext } from '../shared/voice-audit.util';
import {
    GetPeriodQueryDto,
    SaveAdminEvaluationResponseDto,
} from './dto/evaluations.dto';
import { EvaluationsService } from './evaluations.service';

@Controller('voice/admin/evaluations')
@UseGuards(AuthGuard('key-voice'))
export class AdminEvaluationsController {
    constructor(private readonly evaluationsService: EvaluationsService) {}

    @Get()
    list(@Query() query: GetPeriodQueryDto, @Req() req?: any) {
        return this.evaluationsService.listAdminEvaluations(
            query.period_id,
            req?.user?.user,
        );
    }

    @Get(':recordId')
    findOne(@Param('recordId', ParseIntPipe) recordId: number, @Req() req?: any) {
        return this.evaluationsService.getAdminEvaluationById(
            recordId,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

    @Post(':recordId/response')
    @HttpCode(HttpStatus.OK)
    saveResponse(
        @Param('recordId', ParseIntPipe) recordId: number,
        @Body() dto: SaveAdminEvaluationResponseDto,
        @Req() req?: any,
    ) {
        return this.evaluationsService.saveAdminEvaluationResponse(
            recordId,
            dto,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

}
