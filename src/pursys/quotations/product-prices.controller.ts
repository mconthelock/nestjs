import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { ProductPricesService } from './product-prices.service';
import { ResolvePriceDto } from './dto/resolve-price.dto';
import { SetPreferredVendorDto } from './dto/set-preferred-vendor.dto';

@Controller('pursys')
export class ProductPricesController {
    constructor(private readonly productPricesService: ProductPricesService) {}

    @Get('products/:id/prices')
    listProductPrices(
        @Param('id', ParseIntPipe) productId: number,
        @Query('activeOnly') activeOnly?: string,
    ) {
        return this.productPricesService.listProductPrices(
            productId,
            activeOnly === 'true' || activeOnly === '1',
        );
    }

    @Get('products/:id/price-history')
    listPriceHistory(@Param('id', ParseIntPipe) productId: number) {
        return this.productPricesService.listPriceHistory(productId);
    }

    @Patch('product-prices/:priceId/preferred')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    setPreferredVendor(
        @Param('priceId', ParseIntPipe) priceId: number,
        @Body() dto: SetPreferredVendorDto,
    ) {
        return this.productPricesService.setPreferredVendor(priceId, dto);
    }

    @Post('product-prices/resolve')
    resolvePrice(@Body() dto: ResolvePriceDto) {
        return this.productPricesService.resolvePrice(dto);
    }
}
