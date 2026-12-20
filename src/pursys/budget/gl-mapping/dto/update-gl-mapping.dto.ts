import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateGlMappingDto {
    @IsOptional()
    @IsString()
    @MaxLength(30)
    GL_ACCOUNT_CODE?: string | null;
}
