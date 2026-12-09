import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Put,
    Query,
    Req,
} from '@nestjs/common';

import { CopyPositionFormsDto } from './dto/copy-position-forms.dto';
import { UpsertFormDto } from './dto/upsert-form.dto';
import { FormsService } from './forms.service';

@Controller('voice/forms')
export class FormsController {
    constructor(private readonly formsService: FormsService) {}

    @Get()
    findAll(
        @Query('EVALUATION_TYPE') evaluationType?: string,
        @Query('POSITION_CONFIG_ID') positionConfigId?: string,
        @Query('EVALUATOR_TYPE') evaluatorType?: string,
    ) {
        const parsedPositionConfigId =
            positionConfigId !== undefined && positionConfigId !== ''
                ? Number(positionConfigId)
                : undefined;

        return this.formsService.findAll({
            EVALUATION_TYPE: evaluationType || undefined,
            POSITION_CONFIG_ID: parsedPositionConfigId,
            EVALUATOR_TYPE: evaluatorType || undefined,
        });
    }

    @Post('copy-position')
    @HttpCode(HttpStatus.OK)
    copyPosition(@Body() dto: CopyPositionFormsDto, @Req() req?: any) {
        return this.formsService.copyPosition(dto, this.extractActor(req));
    }

    @Put(':evaluationType/:positionConfigId/:evaluatorType')
    @HttpCode(HttpStatus.OK)
    upsert(
        @Param('evaluationType') evaluationType: string,
        @Param('positionConfigId', ParseIntPipe) positionConfigId: number,
        @Param('evaluatorType') evaluatorType: string,
        @Body() dto: UpsertFormDto,
        @Req() req?: any,
    ) {
        return this.formsService.upsert(
            evaluationType,
            positionConfigId,
            evaluatorType,
            dto,
            this.extractActor(req),
        );
    }

    private extractActor(req?: any): string | undefined {
        const user = req?.user;
        return (
            user?.SEMPNO ||
            user?.empno ||
            user?.username ||
            user?.id ||
            (typeof req?.headers?.['x-user-id'] === 'string'
                ? req.headers['x-user-id']
                : undefined)
        );
    }
}
