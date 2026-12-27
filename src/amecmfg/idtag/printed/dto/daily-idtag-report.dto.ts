import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class DailyIdtagReportDto {
    @IsOptional()
    to?: string | string[];

    @IsOptional()
    cc?: string | string[];

    @IsOptional()
    bcc?: string | string[];

    @IsOptional()
    @IsString()
    date?: string;

    @IsOptional()
    @IsBoolean()
    sendWhenEmpty?: boolean;

    @IsOptional()
    @IsBoolean()
    dryRun?: boolean;

    @IsOptional()
    @IsBoolean()
    includeExcel?: boolean;

    @IsOptional()
    @IsBoolean()
    force?: boolean;
}
