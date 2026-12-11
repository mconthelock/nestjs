import { IsNotEmpty, IsString } from 'class-validator';
import { GetRejectNoDto } from './get-reject-no.dto';

export class GetDailyDetailDto extends GetRejectNoDto {
    // เช่น '060704' (ส่งเป็น string เพื่อไม่ให้ 0 นำหน้าหาย)
    @IsString()
    @IsNotEmpty()
    sSecCode: string;
}
