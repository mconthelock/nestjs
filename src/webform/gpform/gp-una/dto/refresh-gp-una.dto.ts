import { Type } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class RefreshGpUnaDto extends FormDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    EMPNO: string;
}
