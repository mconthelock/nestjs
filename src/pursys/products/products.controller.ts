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
    UploadedFiles,
    UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { normalizeCategoryOwners } from 'src/common/Entities/pursys/table/CATEGORIES.entity';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateProductStatusDto } from './dto/update-product-status.dto';
import { ProductQueryDto } from './dto/product-query.dto';

const ALLOWED_PRODUCT_IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i;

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
    getSummary(@Query('ownerCodes') ownerCodes?: string) {
        return this.productsService.getSummary(normalizeCategoryOwners(ownerCodes));
    }

    @Get('images/:filename')
    getImage(@Param('filename') filename: string) {
        return this.productsService.getImageStream(filename);
    }

    @Post('images')
    @UseInterceptors(
        FilesInterceptor('files', 10, {
            limits: {
                fileSize: 10 * 1024 * 1024, // 10 MB per image
            },
            fileFilter: (_req, file, cb) => {
                if (!ALLOWED_PRODUCT_IMAGE_EXT.test(file.originalname)) {
                    return cb(
                        new BadRequestException(
                            'รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP, GIF) เท่านั้น',
                        ),
                        false,
                    );
                }
                cb(null, true);
            },
        }),
    )
    uploadImages(
        @UploadedFiles() files: Express.Multer.File[],
        @Req() req: Request,
    ) {
        const proto =
            (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() ||
            req.protocol ||
            'http';
        const host = req.get('host') || 'localhost';
        const publicBaseUrl =
            process.env.PUBLIC_API_URL?.trim() || `${proto}://${host}`;

        return this.productsService.saveImages(files, publicBaseUrl);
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
