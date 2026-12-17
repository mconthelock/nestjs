import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class ConfirmSpecIsForm2Dto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    NFRMNO: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    VORGNO: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    CYEAR: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    CYEAR2: string;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    NRUNNO: number;

    @ApiProperty({ description: 'Acting employee number' })
    @IsString()
    @IsNotEmpty()
    EMPNO: string;

    @ApiProperty({ enum: ['confirm', 'return'], description: 'Action: confirm or return' })
    @IsIn(['confirm', 'return'])
    ACTION: 'confirm' | 'return';

    @ApiPropertyOptional({
        enum: ['USER', 'IS'],
        description: 'Sign-off side: USER or IS (required when ACTION = confirm)',
    })
    @IsOptional()
    @IsIn(['USER', 'IS'])
    SIDE?: 'USER' | 'IS';

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;
}
