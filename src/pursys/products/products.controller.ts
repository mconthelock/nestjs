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
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateProductStatusDto } from './dto/update-product-status.dto';
import { ProductQueryDto } from './dto/product-query.dto';

@Controller('pursys/products')
export class ProductsController {
    constructor(private readonly productsService: ProductsService) {}

    @Get('server-side')
    findServerSideGet(@Query() query: ProductQueryDto) {
        return this.productsService.findServerSide(query);
    }

    @Post('server-side')
    findServerSidePost(@Body() query: ProductQueryDto) {
        return this.productsService.findServerSide(query);
    }

    @Get('summary')
    getSummary() {
        return this.productsService.getSummary();
    }

    @Get()
    findAll() {
        return this.productsService.findAll();
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.productsService.findOne(id);
    }

    @Post()
    create(@Body() dto: CreateProductDto) {
        return this.productsService.create(dto);
    }

    @Patch(':id')
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
        return this.productsService.update(id, dto);
    }

    @Patch(':id/status')
    updateStatus(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateProductStatusDto,
    ) {
        return this.productsService.updateStatus(id, dto.STATUS);
    }

    @Delete(':id')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.productsService.remove(id);
    }
}
