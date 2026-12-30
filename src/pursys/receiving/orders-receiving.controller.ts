import { Controller, Get, Param } from '@nestjs/common';
import { ReceivingIngestionService } from './receiving-ingestion.service';

@Controller('pursys/orders')
export class OrdersReceivingController {
    constructor(
        private readonly ingestionService: ReceivingIngestionService,
    ) {}

    @Get(':id/receivings')
    getOrderReceivings(@Param('id') id: string) {
        return this.ingestionService.getOrderReceivings(id);
    }
}
