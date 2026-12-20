import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryColumn,
    UpdateDateColumn,
} from 'typeorm';
import { boolIntTransformer } from 'src/common/utils/typeorm-transformers';
import { BudgetCategory } from './BUDGET_CATEGORIES.entity';

@Entity({ name: 'BUDGET_MAIN_TYPES', schema: 'PURSYS', database: 'pursys' })
export class BudgetMainType {
    @PrimaryColumn({ name: 'CODE', type: 'varchar', length: 2 })
    CODE: string;

    @Column({ name: 'NAME_TH', type: 'varchar', length: 255 })
    NAME_TH: string;

    @Column({ name: 'NAME_EN', type: 'varchar', length: 255, nullable: true })
    NAME_EN: string | null;

    @Column({
        name: 'IS_ACTIVE',
        type: 'smallint',
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_ACTIVE: boolean;

    @Column({ name: 'CREATED_BY', type: 'varchar', length: 20, nullable: true })
    CREATED_BY: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @OneToMany(() => BudgetCategory, (category) => category.mainType)
    categories?: BudgetCategory[];
}
