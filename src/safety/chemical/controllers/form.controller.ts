import {
    Body,
    Controller,
    Get,
    Param,
    Post,
    Req,
    UploadedFiles,
    UseInterceptors,
} from '@nestjs/common';
import { FormService } from '../services/form.service';
import { Request } from 'express';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';
import { CreateFormDto } from '../dto/form.dto';

@Controller('safety/chemical/form')
export class FormController {
    constructor(private readonly service: FormService) {}

    @Post()
    @UseTransaction('gpreportConnection')
    @UseInterceptors(getFileUploadInterceptor())
    create(
        @Body() dto: CreateFormDto,
        @UploadedFiles() files: Express.Multer.File[],
        @Req() req: Request,
    ) {
        return this.service.request(dto, files, getClientIP(req));
    }
}
