import { IsIn } from 'class-validator';

export class ReorderQuestionDto {
    @IsIn(['up', 'down'])
    direction: 'up' | 'down';
}
