import {
    Body,
    Controller,
    Get,
    Headers,
    HttpCode,
    HttpStatus,
    Optional,
    Param,
    ParseIntPipe,
    Post,
    Query,
    UnauthorizedException,
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import {
    SearchReceivingDto,
    WhReceivingEventsDto,
} from './dto/receiving.dto';
import { WhSystemAdapter } from './adapters/wh-system.adapter';
import { ReceivingIngestionService } from './receiving-ingestion.service';

@Controller('pursys/receiving')
export class ReceivingController {
    private readonly whAdapter: WhSystemAdapter;

    constructor(
        private readonly ingestionService: ReceivingIngestionService,
        @Optional() whSystemAdapter?: WhSystemAdapter,
    ) {
        this.whAdapter = whSystemAdapter ?? new WhSystemAdapter();
    }

    @Post('search')
    @HttpCode(HttpStatus.OK)
    search(@Body() dto: SearchReceivingDto) {
        return this.ingestionService.search(dto);
    }

    @Get('kpis')
    getKpis(@Query('deptCode') deptCode?: string) {
        return this.ingestionService.getKpis(deptCode);
    }

    @Get('sync/health')
    getSyncHealth() {
        return this.ingestionService.getSyncHealth();
    }

    @Get(':id')
    getById(@Param('id', ParseIntPipe) id: number) {
        return this.ingestionService.getById(id);
    }

    @Post('sync/as400')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    syncAs400(@Body() body?: { actorEmpNo?: string }) {
        return this.ingestionService.syncFromAs400(
            body?.actorEmpNo || 'MANUAL_AS400_SYNC',
        );
    }

    @Post('wh-events')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    ingestWhEvents(
        @Headers('x-internal-api-key') apiKey: string,
        @Body() dto: WhReceivingEventsDto,
    ) {
        const expected =
            process.env.INTERNAL_API_KEY || 'amec-scm-internal-dev-key';
        if (!apiKey || apiKey !== expected) {
            throw new UnauthorizedException('Invalid internal API key');
        }

        const actorEmpNo = dto.actorEmpNo || 'WH_SYSTEM';
        const normalized = this.whAdapter.normalizeBatch(
            dto.events,
            actorEmpNo,
        );

        return this.ingestionService.ingestNormalized(normalized, actorEmpNo);
    }
}
