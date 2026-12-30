import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Req,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { QuotationsService } from './quotations.service';
import { QuotationOcrService } from './quotation-ocr.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { ApproveQuotationDto } from './dto/approve-quotation.dto';
import { RejectQuotationDto } from './dto/reject-quotation.dto';
import { QuotationQueryDto } from './dto/quotation-query.dto';
import {
    ParseQuotationDocumentDto,
    RematchQuotationProductsDto,
} from './dto/parse-quotation-document.dto';

const ALLOWED_QUOTATION_DOC_EXT = /\.(pdf|jpe?g|png|webp)$/i;

@Controller('pursys/quotations')
export class QuotationsController {
    constructor(
        private readonly quotationsService: QuotationsService,
        private readonly quotationOcrService: QuotationOcrService,
    ) {}

    @Get()
    findAll(@Query() query: QuotationQueryDto) {
        return this.quotationsService.findAll(query);
    }

    @Get('documents/:filename')
    getDocument(@Param('filename') filename: string) {
        return this.quotationOcrService.getDocumentStream(filename);
    }

    @Post('parse-document')
    @UseInterceptors(
        FileInterceptor('file', {
            limits: {
                fileSize: 15 * 1024 * 1024, // 15 MB
            },
            fileFilter: (_req, file, cb) => {
                if (!ALLOWED_QUOTATION_DOC_EXT.test(file.originalname)) {
                    return cb(
                        new BadRequestException(
                            'รองรับเฉพาะไฟล์ PDF และรูปภาพ (JPG/PNG/WEBP) เท่านั้น',
                        ),
                        false,
                    );
                }
                cb(null, true);
            },
        }),
    )
    parseDocument(
        @UploadedFile() file: Express.Multer.File,
        @Body() dto: ParseQuotationDocumentDto,
        @Req() req: Request,
    ) {
        const proto =
            (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() ||
            req.protocol ||
            'http';
        const host = req.get('host') || 'localhost';
        const publicBaseUrl =
            process.env.PUBLIC_API_URL?.trim() || `${proto}://${host}`;

        return this.quotationOcrService.parseAndMatchDocument(file, {
            vendorCode: dto.vendorCode,
            mode: dto.mode,
            publicBaseUrl,
        });
    }

    @Post('match-products')
    matchProducts(@Body() dto: RematchQuotationProductsDto) {
        return this.quotationOcrService.rematchItems(dto.vendorCode, dto.items);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.quotationsService.findOne(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    create(@Body() dto: CreateQuotationDto) {
        return this.quotationsService.create(dto);
    }

    @Patch(':id')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateQuotationDto) {
        return this.quotationsService.update(id, dto);
    }

    @Delete(':id')
    @UseTransaction('mitsuConnection')
    remove(
        @Param('id', ParseIntPipe) id: number,
        @Query('requestedBy') requestedBy?: string,
    ) {
        return this.quotationsService.remove(id, requestedBy);
    }

    @Post(':id/submit')
    @UseTransaction('mitsuConnection')
    submit(@Param('id', ParseIntPipe) id: number) {
        return this.quotationsService.submit(id);
    }

    @Post(':id/approve')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approve(@Param('id', ParseIntPipe) id: number, @Body() dto: ApproveQuotationDto) {
        return this.quotationsService.approve(id, dto);
    }

    @Post(':id/reject')
    @UseTransaction('mitsuConnection')
    reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectQuotationDto) {
        return this.quotationsService.reject(id, dto);
    }
}
