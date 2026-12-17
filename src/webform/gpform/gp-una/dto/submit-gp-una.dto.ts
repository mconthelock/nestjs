import { Type } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class SubmitGpUnaDto extends FormDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    EMPNO: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    REMARK?: string;
}
