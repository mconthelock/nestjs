import { IsBoolean, IsOptional } from 'class-validator';

export class SetPreferredVendorDto {
    @IsBoolean()
    IS_PREFERRED_VENDOR: boolean;

    @IsOptional()
    @IsBoolean()
    syncDefaultVendor?: boolean = true;
}
