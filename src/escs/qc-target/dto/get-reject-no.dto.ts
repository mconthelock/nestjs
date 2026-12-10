import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class GetRejectNoDto {
    // ปี ค.ศ. ที่ period เริ่มต้น (เม.ย.) เช่น 2026 = 2026-04 ถึง 2027-03
    // ไม่ส่งมา = period ปัจจุบัน
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2100) // กันการส่งปี พ.ศ. เข้ามา
    @IsOptional()
    year?: number;
}
