import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Put,
    Req,
    UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { extractVoiceAuditContext } from '../shared/voice-audit.util';
import {
    AddEvaluateesDto,
    BulkUpdateEvaluateesDto,
    DeleteEvaluateesDto,
    ImportEvaluateesDto,
    UpsertEvaluateeDto,
} from './dto/evaluatees.dto';
import { EvaluateesService } from './evaluatees.service';

@Controller('voice/periods/:periodId/evaluatees')
@UseGuards(AuthGuard('key-voice'))
export class EvaluateesController {
    constructor(private readonly evaluateesService: EvaluateesService) {}

    @Get()
    findAll(@Param('periodId', ParseIntPipe) periodId: number, @Req() req?: any) {
        return this.evaluateesService.findAll(periodId, req?.user?.user);
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    addEvaluatees(
        @Param('periodId', ParseIntPipe) periodId: number,
        @Body() dto: AddEvaluateesDto,
        @Req() req?: any,
    ) {
        return this.evaluateesService.addEvaluatees(
            periodId,
            dto,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

    @Patch('bulk')
    bulkUpdate(
        @Param('periodId', ParseIntPipe) periodId: number,
        @Body() dto: BulkUpdateEvaluateesDto,
        @Req() req?: any,
    ) {
        return this.evaluateesService.bulkUpdate(
            periodId,
            dto,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

    @Post('import')
    @HttpCode(HttpStatus.OK)
    importEvaluatees(
        @Param('periodId', ParseIntPipe) periodId: number,
        @Body() dto: ImportEvaluateesDto,
        @Req() req?: any,
    ) {
        return this.evaluateesService.importEvaluatees(
            periodId,
            dto,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

    @Put(':empno')
    upsertEvaluatee(
        @Param('periodId', ParseIntPipe) periodId: number,
        @Param('empno') empno: string,
        @Body() dto: UpsertEvaluateeDto,
        @Req() req?: any,
    ) {
        return this.evaluateesService.upsertEvaluatee(
            periodId,
            empno,
            dto,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

    @Delete()
    removeEvaluatees(
        @Param('periodId', ParseIntPipe) periodId: number,
        @Body() dto: DeleteEvaluateesDto,
        @Req() req?: any,
    ) {
        return this.evaluateesService.removeEvaluatees(
            periodId,
            dto,
            req?.user?.user,
            extractVoiceAuditContext(req),
        );
    }

}
