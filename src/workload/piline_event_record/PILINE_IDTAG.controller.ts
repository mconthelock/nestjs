import {
    Controller,
    Get,
    Param,
    Injectable,
    BadRequestException,
    NotFoundException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class PilineIdtagService {
    constructor(
        @InjectDataSource('workloadConnection')
        private readonly workload: DataSource,
    ) {}

    private async findMaterials(order: string, drawing: string): Promise<{
        MAT_CODE: string;
        MAT_NAME: string;
        PROTECT_SHEET: string | null;
    }[]> {
        if (!order || !drawing) return [];
        if (this.workload.options.type !== 'oracle') {
            throw new ServiceUnavailableException(
                'Material Code requires the Oracle workload database link',
            );
        }
        const escapeLike = (value: string) => value.replace(/[!%_]/g, (char) => '!' + char);
        const pattern = `%${escapeLike(order)}%${drawing.split(/\s+/).map(escapeLike).join('%')}%`;
        try {
            return await this.workload.query(
                `SELECT DISTINCT material.MAT_CODE, material.MAT_NAME, material.PROTECT_SHEET
                 FROM AMEC.F_D011_PROCESS_SCHEDULES@PILINE_PIIS_LINK schedule
                 JOIN WORKLOAD.PILINE_MATERIAL_MST material
                   ON material.MAT_CODE = TRIM(schedule.MATERIAL_ID)
                 WHERE schedule.BEND_NC LIKE :1 ESCAPE '!' AND material.STATUS = '1'
                 ORDER BY material.MAT_NAME, material.MAT_CODE`,
                [pattern],
            );
        } catch {
            throw new ServiceUnavailableException(
                'ไม่สามารถโหลด Material Code กรุณาตรวจสอบ PILINE_PIIS_LINK และ PILINE_MATERIAL_MST',
            );
        }
    }

    async findByIdTag(idtag: string) {
        const tag = idtag.replace(/\s/g, '').trim();
        if (tag.length !== 11) throw new BadRequestException('ID Tag must contain 11 characters');
        const oracle = this.workload.options.type === 'oracle';
        const [data] = await this.workload.query(
            `SELECT F11K01, F11K04, F11K05, F11K06, F11K11, F11K15, F11K16, F11K18
             FROM F110KP
             WHERE F11K01 = ${oracle ? ':1 AND ROWNUM <= 1' : '? LIMIT 1'}`,
            [tag],
        );
        if (!data) throw new NotFoundException('ID Tag not found in F110KP');
        const order = String(data.F11K04 ?? '')
            .trim()
            .replace(/-/g, '');
        const materials = await this.findMaterials(order, String(data.F11K16 ?? '').trim());
        return { status: true, data, materialCodes: materials.map((row) => row.MAT_CODE), materials };
    }
}

@Controller('workload/piline_event_record/idtag')
export class PilineIdtagController {
    constructor(private readonly service: PilineIdtagService) {}

    @Get(':idtag')
    findByIdTag(@Param('idtag') idtag: string) {
        return this.service.findByIdTag(idtag);
    }
}
