import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CreateBudgetApprovalRuleDto } from './create-budget-approval-rule.dto';

export class UpdateBudgetApprovalRuleDto extends PartialType(
    CreateBudgetApprovalRuleDto,
) {
    @IsOptional()
    @IsString()
    @MaxLength(20)
    UPDATED_BY?: string | null;
}
