import { IsBoolean } from 'class-validator';

export class UpdateBudgetCategoryStatusDto {
    @IsBoolean()
    IS_ACTIVE: boolean;
}
