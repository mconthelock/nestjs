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
    Req,
    Res,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import {
    CreatefeotDetails,
    CreatefeotForm,
    CreateFileOTDto,
} from './dto/create-fe-ot.dto';
import { getClientIP } from 'src/common/utils/ip.utils';
import { Request, Response } from 'express';
import { FEOTService } from './fe-ot.service';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { UpdatefeotDto, UpdateFEOTRequests } from './dto/update-fe-ot.dto';

@Controller('feform/fe-ot')
export class FEOTController {
    constructor(private readonly feotService: FEOTService) {}

    @Post()
    @UseTransaction('webformConnection')
    @UseInterceptors(getFileUploadInterceptor('attachfile'))
    create(
        @Body() dto: CreatefeotDetails,
        @UploadedFile() file: Express.Multer.File,
    ) {
        return this.feotService.create(dto, file);
    }

    @Get('/:planyear/:planmonth/:sempno')
    getDataOT(
        @Param('planyear') planyear: number,
        @Param('planmonth') planmonth: number,
        @Param('sempno') sempno: string,
    ) {
        return this.feotService.getDataOT({
            PLANYEAR: planyear,
            PLANMONTH: planmonth,
            SEMPNO: sempno,
        });
    }

    @Get('/:planyear/:planmonth')
    getDataOTall(
        @Param('planyear') planyear: number,
        @Param('planmonth') planmonth: number,
    ) {
        return this.feotService.getDataOTall({
            PLANYEAR: planyear,
            PLANMONTH: planmonth,
        });
    }

    @Get()
    getshowdataOT() {
        return this.feotService.getshowdataOT();
    }

    @Delete('/:planyear/:planmonth/:sempno/:wdate')
    remove(
        @Param('planyear', ParseIntPipe) planyear: number,
        @Param('planmonth', ParseIntPipe) planmonth: number,
        @Param('sempno') sempno: string,
        @Param('wdate') wdate: string,
    ) {
        return this.feotService.remove({
            PLANYEAR: planyear,
            PLANMONTH: planmonth,
            SEMPNO: sempno,
            WORKDATE: wdate,
        });
    }

    @Patch('/update')
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor('attachfile'))
    update(
        @Body() dto: UpdatefeotDto,
        @UploadedFile() file: Express.Multer.File,
    ) {
        console.log('dto', dto);
        console.log('file', file);
        return this.feotService.update(dto, file);
    }

    @Get('/:planyear/:planmonth/:sempno/:workdate/download')
    download(
        @Param('planyear', ParseIntPipe) planyear: number,
        @Param('planmonth', ParseIntPipe) planmonth: number,
        @Param('sempno') sempno: string,
        @Param('workdate') workdate: string,
        @Res() res: Response,
    ) {
        return this.feotService.download(
            {
                PLANYEAR: planyear,
                PLANMONTH: planmonth,
                SEMPNO: sempno,
                WORKDATE: workdate,
            },
            res,
        );
    }

    @Post('/createForm')
    @UseTransaction('webformConnection')
    createForm(@Req() req: Request) {
        const ip = getClientIP(req);
        return this.feotService.createForm(ip);
    }

    @Get('/:fno/:orgno/:cyear/:cyear2/:nrunno')
    findOne(
        @Param('fno') fno: number,
        @Param('orgno') orgno: string,
        @Param('cyear') cyear: string,
        @Param('cyear2') cyear2: string,
        @Param('nrunno') nrunno: number,
    ) {
        return this.feotService.findOne({
            NFRMNO: fno,
            VORGNO: orgno,
            CYEAR: cyear,
            CYEAR2: cyear2,
            NRUNNO: nrunno,
        });
    }

    @Patch('/updateotrequest')
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    updateRequest(@Body() dto: UpdateFEOTRequests, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.feotService.doaction(dto, ip);
    }

    @Post('/uploadfile')
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor('upfile'))
    uploadfileOT(
        @Body() dto: CreateFileOTDto,
        @UploadedFile() file: Express.Multer.File,
    ) {
        return this.feotService.uploadfileOT(dto, file);
    }

    @Delete('/deleteAttachmentRecord/:fileId')
    deletefileOTrequest(@Query('fileId', ParseIntPipe) fileId: number) {
        return this.feotService.deleteAttachmentRecord(fileId);
    }
}
