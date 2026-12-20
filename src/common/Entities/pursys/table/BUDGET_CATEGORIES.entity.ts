import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { boolIntTransformer } from 'src/common/utils/typeorm-transformers';
import { BudgetMainType } from './BUDGET_MAIN_TYPES.entity';
import { BudgetLine } from './BUDGET_LINES.entity';

export enum BudgetCategoryScope {
    DEPT = 'DEPT',
    SHARED_DEF = 'SHARED_DEF',
    SHARED_POOL = 'SHARED_POOL',
}

@Entity({ name: 'BUDGET_CATEGORIES', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_BCAT_MAIN_TYPE', ['MAIN_TYPE_CODE'])
@Index('IDX_BCAT_PARENT', ['PARENT_ID'])
@Index('IDX_BCAT_SCOPE_OWNER', ['SCOPE', 'OWNER_DEPT_ID'])
@Index('IDX_BCAT_GL', ['GL_ACCOUNT_CODE'])
export class BudgetCategory {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'MAIN_TYPE_CODE', type: 'varchar', length: 2 })
    MAIN_TYPE_CODE: string;

    @Column({ name: 'PARENT_ID', type: 'int', nullable: true })
    PARENT_ID: number | null;

    @Column({ name: 'CODE', type: 'varchar', length: 50 })
    CODE: string;

    @Column({ name: 'NAME_TH', type: 'varchar', length: 255 })
    NAME_TH: string;

    @Column({ name: 'NAME_EN', type: 'varchar', length: 255, nullable: true })
    NAME_EN: string | null;

    @Column({
        name: 'SCOPE',
        type: 'varchar',
        length: 20,
        default: BudgetCategoryScope.DEPT,
    })
    SCOPE: BudgetCategoryScope;

    @Column({ name: 'OWNER_DEPT_ID', type: 'varchar', length: 30, nullable: true })
    OWNER_DEPT_ID: string | null;

    @Column({
        name: 'IS_LEAF',
        type: 'smallint',
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_LEAF: boolean;

    @Column({ name: 'GL_ACCOUNT_CODE', type: 'varchar', length: 30, nullable: true })
    GL_ACCOUNT_CODE: string | null;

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

    @ManyToOne(() => BudgetMainType, (mainType) => mainType.categories)
    @JoinColumn({ name: 'MAIN_TYPE_CODE', referencedColumnName: 'CODE' })
    mainType?: BudgetMainType;

    @ManyToOne(() => BudgetCategory, (category) => category.children, {
        nullable: true,
    })
    @JoinColumn({ name: 'PARENT_ID', referencedColumnName: 'ID' })
    parent?: BudgetCategory | null;

    @OneToMany(() => BudgetCategory, (category) => category.parent)
    children?: BudgetCategory[];

    @OneToMany(() => BudgetLine, (line) => line.category)
    budgetLines?: BudgetLine[];
}
