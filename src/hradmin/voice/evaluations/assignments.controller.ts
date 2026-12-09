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
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { extractVoiceAuditContext } from '../shared/voice-audit.util';
import { normalizeEmpno } from '../shared/voice-crypto.util';
import {
    GetMyAssignmentsQueryDto,
    SaveEvaluationResponseDto,
} from './dto/evaluations.dto';
import { EvaluationsService } from './evaluations.service';

@Controller('voice/assignments')
@UseGuards(AuthGuard('jwt'))
export class AssignmentsController {
    constructor(private readonly evaluationsService: EvaluationsService) {}

    private extractAuthEmpno(req?: any): string {
        const empno = normalizeEmpno(
            req?.user?.userid ??
                req?.user?.user?.users ??
                req?.user?.SEMPNO ??
                req?.user?.empno,
        );
        if (!empno) {
            throw new UnauthorizedException('Authenticated employee ID not found');
        }
        return empno;
    }

    @Get('my')
    listMy(@Query() query: GetMyAssignmentsQueryDto, @Req() req?: any) {
        return this.evaluationsService.listMyAssignments(
            query.period_id,
            this.extractAuthEmpno(req),
            query.evaluator_empno,
        );
    }

    @Get(':assignmentId')
    findOne(
        @Param('assignmentId', ParseIntPipe) assignmentId: number,
        @Req() req?: any,
    ) {
        return this.evaluationsService.getMyAssignmentById(
            assignmentId,
            this.extractAuthEmpno(req),
        );
    }

    @Post(':assignmentId/response')
    @HttpCode(HttpStatus.OK)
    saveResponse(
        @Param('assignmentId', ParseIntPipe) assignmentId: number,
        @Body() dto: SaveEvaluationResponseDto,
        @Req() req?: any,
    ) {
        return this.evaluationsService.saveMyAssignmentResponse(
            assignmentId,
            dto,
            this.extractAuthEmpno(req),
            extractVoiceAuditContext(req),
        );
    }
}
