import { Injectable, NotFoundException } from '@nestjs/common';
import { QrPmmotorLabelDataDto, PrintQrPmmotorDto } from './dto/qr-pmmotor.dto';
import { QrPmmotorRepository } from './qr-pmmotor.repository';

@Injectable()
export class QrPmmotorService {
    constructor(private readonly repo: QrPmmotorRepository) {}

    async getLabelData(data: QrPmmotorLabelDataDto) {
        try {
            const res = await this.repo.getLabelData(data);
            return {
                status: true,
                message: `Data Found ${res.length} records`,
                data: res,
            };
        } catch (error) {
            throw error;
        }
    }

    async getByOrder(order: string) {
        try {
            const res = await this.repo.getByOrder(order);
            if (!res) {
                throw new NotFoundException(`Order not found ${order}`);
            }
            return {
                status: true,
                data: res,
            };
        } catch (error) {
            throw error;
        }
    }

    async print(dto: PrintQrPmmotorDto) {
        try {
            const data = dto.DATA.map((d) => ({
                PROD: d.PROD,
                PRI: d.PERIOD,
                ORD: d.ORDERNO,
                SERIAL: d.SERIALNO,
                PRINTDATE: new Date(),
                USER_PRINT: dto.EMPNO,
                ITEM: d.ITEMNO,
            }));
            await this.repo.create(data);
            return {
                status: true,
                message: 'Save data success',
            };
        } catch (error) {
            throw error;
        }
    }
}
