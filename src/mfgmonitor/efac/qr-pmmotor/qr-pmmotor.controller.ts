import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { QrPmmotorService } from './qr-pmmotor.service';
import { QrPmmotorLabelDataDto, PrintQrPmmotorDto } from './dto/qr-pmmotor.dto';

@Controller('mfgmonitor/qr-pmmotor')
export class QrPmmotorController {
    constructor(private readonly service: QrPmmotorService) {}

    @Post('label-data')
    labelData(@Body() data: QrPmmotorLabelDataDto) {
        return this.service.getLabelData(data);
    }

    @Get('order/:order')
    getByOrder(@Param('order') order: string){
        return this.service.getByOrder(order);
    }

    @Post('print')
    print(@Body() dto: PrintQrPmmotorDto){
        return this.service.print(dto);
    }
}
