import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import {
    CreateBaselineRevisionDto,
    CreateModuleDto,
    CreateProgramDto,
    SearchModuleDto,
    SearchProgramDto,
    SyncFormRevisionDto,
    UpdateModuleDto,
    UpdateProgramDto,
    UpdateRevisionDto,
} from './dto/program.dto';
import { ProgramService } from './program.service';

@ApiTags('DOCINV Program Master')
@Controller('docinv/program')
export class ProgramController {
    constructor(private readonly programService: ProgramService) {}

    // ------------------------------------------------------------------------
    // DIVISIONS
    // ------------------------------------------------------------------------

    @Get('divisions')
    @ApiOperation({ summary: 'List division owner codes (matching formmst FormDept owners)' })
    listDivisions() {
        return this.programService.listDivisions();
    }

    // ------------------------------------------------------------------------
    // PROGRAMS
    // ------------------------------------------------------------------------

    @Get()
    @ApiOperation({ summary: 'List programs from DOCINV.PROGRAM_MST' })
    listPrograms(@Query() query: SearchProgramDto) {
        return this.programService.listPrograms(query);
    }

    @Post()
    @ApiOperation({ summary: 'Create a new program in DOCINV.PROGRAM_MST' })
    @UseTransaction('mitsuConnection')
    createProgram(@Body() dto: CreateProgramDto) {
        return this.programService.createProgram(dto);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update program name/code/status in DOCINV.PROGRAM_MST' })
    @UseTransaction('mitsuConnection')
    updateProgram(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateProgramDto,
    ) {
        return this.programService.updateProgram(id, dto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete program if no modules or IS-SPEC records are linked' })
    @UseTransaction('mitsuConnection')
    deleteProgram(@Param('id', ParseIntPipe) id: number) {
        return this.programService.deleteProgram(id);
    }

    // ------------------------------------------------------------------------
    // MODULES
    // ------------------------------------------------------------------------

    @Get('modules')
    @ApiOperation({
        summary: 'List modules with current effective revision, next rev no, and IN_REVIEW block state',
    })
    @UseTransaction('mitsuConnection')
    listModules(@Query() query: SearchModuleDto) {
        return this.programService.listModules(query);
    }

    @Post('modules')
    @ApiOperation({ summary: 'Create a new module in DOCINV.PROGRAM_MODULE' })
    @UseTransaction('mitsuConnection')
    createModule(@Body() dto: CreateModuleDto) {
        return this.programService.createModule(dto);
    }

    @Patch('modules/:id')
    @ApiOperation({ summary: 'Update module name/code/status in DOCINV.PROGRAM_MODULE' })
    @UseTransaction('mitsuConnection')
    updateModule(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateModuleDto,
    ) {
        return this.programService.updateModule(id, dto);
    }

    @Delete('modules/:id')
    @ApiOperation({ summary: 'Delete module if no revisions or IS-SPEC records are linked' })
    @UseTransaction('mitsuConnection')
    deleteModule(@Param('id', ParseIntPipe) id: number) {
        return this.programService.deleteModule(id);
    }

    // ------------------------------------------------------------------------
    // REVISIONS
    // ------------------------------------------------------------------------

    @Get('modules/:id/revisions')
    @ApiOperation({ summary: 'Get revision history timeline and state for a module' })
    @UseTransaction('mitsuConnection')
    getModuleRevisions(@Param('id', ParseIntPipe) id: number) {
        return this.programService.getModuleRevisions(id);
    }

    @Post('modules/:id/revisions/baseline')
    @ApiOperation({ summary: 'Record a baseline EFFECTIVE revision (no Webflow form) for a module' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createBaselineRevision(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: CreateBaselineRevisionDto,
    ) {
        return this.programService.createBaselineRevision(id, dto);
    }

    @Patch('revisions/:revId')
    @ApiOperation({ summary: 'Update revision summary (and rev no for baseline revisions)' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateRevision(
        @Param('revId', ParseIntPipe) revId: number,
        @Body() dto: UpdateRevisionDto,
    ) {
        return this.programService.updateRevision(revId, dto);
    }

    @Delete('revisions/:revId')
    @ApiOperation({ summary: 'Delete revision if not linked to IS-SPEC and has no child revisions' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteRevision(
        @Param('revId', ParseIntPipe) revId: number,
        @Query('UPDATED_BY') updatedBy?: string,
    ) {
        return this.programService.deleteRevision(revId, updatedBy);
    }

    @Post('revisions/sync-form')
    @ApiOperation({ summary: 'Sync a linked IS-SPEC form status (CST) into DOCINV.PROGRAM_MODULE_REV' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    syncFormRevision(@Body() dto: SyncFormRevisionDto) {
        return this.programService.syncRevisionByFormKey(
            {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            },
            dto.CST,
            dto.UPDATED_BY,
        );
    }
}
