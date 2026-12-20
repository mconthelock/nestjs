import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export class IeBgpActionDto {
    @ValidateIf((o) => o.EMPNO === undefined)
    @IsOptional()
    @IsString()
    @MaxLength(20)
    empNo?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    EMPNO?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    remark?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    REMARK?: string;
}
