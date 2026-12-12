import {
    Body,
    Controller,
    Post,
    Req,
    UploadedFiles,
    UseInterceptors,
} from '@nestjs/common';
import { FormService } from '../services/form.service';
import { ModifyService } from '../services/modify.service';
import { Request } from 'express';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';
import {
    CreateFormDto,
    ModifyDto,
    CancelDto,
    ApproveDto,
} from '../dto/form.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { ApproveService } from '../services/approve.service';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';

@Controller('safety/chemical/form')
export class FormController {
    constructor(
        private readonly service: FormService,
        private readonly modifyService: ModifyService,
        private readonly approveService: ApproveService,
    ) {}

    @Post()
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    create(
        @Body() dto: CreateFormDto,
        @UploadedFiles() files: Express.Multer.File[],
        @Req() req: Request,
    ) {
        return this.service.request(dto, files, getClientIP(req));
    }

    @Post('modify')
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    update(@Body() dto: ModifyDto, @Req() req: Request) {
        return this.modifyService.modify(dto, getClientIP(req));
    }

    @Post('cancel')
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    cancel(@Body() dto: CancelDto, @Req() req: Request) {
        return this.modifyService.cancel(dto, getClientIP(req));
    }

    @Post('detail')
    detail(@Body() form: FormDto) {
        return this.service.detail(form);
    }

    @Post('approve')
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    approve(
        @Body() dto: ApproveDto,
        @UploadedFiles() files: Express.Multer.File[],
        @Req() req: Request,
    ) {
        return this.approveService.approve(dto, files, getClientIP(req));
    }

    @Post("modify/approve")
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    modifyApprove(
        @Body() dto: doactionFlowDto,
        @UploadedFiles() files: Express.Multer.File[],
        @Req() req: Request,
    ) {
        return this.modifyService.approve(dto, files, getClientIP(req), 'modify');
    }

    @Post("cancel/approve")
    @UseTransaction('webformConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    cancelApprove(
        @Body() dto: doactionFlowDto,
        @UploadedFiles() files: Express.Multer.File[],
        @Req() req: Request,
    ) {
        return this.modifyService.approve(dto, files, getClientIP(req), 'cancel');
    }
}
