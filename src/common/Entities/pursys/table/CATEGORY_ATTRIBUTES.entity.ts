import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    ManyToOne,
    JoinColumn,
    Index,
    Unique,
} from 'typeorm';
import { Category } from './CATEGORIES.entity';

export enum AttributeDataType {
    TEXT = 'text',
    NUMBER = 'number',
    OPTION = 'option',
}

export enum OptionSource {
    NONE = 'none',
    FIXED = 'fixed',
    FUNCTION = 'function',
}

@Entity({ name: 'CATEGORY_ATTRIBUTES', schema: 'PURSYS', database: 'pursys' })
@Unique('UK_CAT_ATTR_NAME', ['CATEGORY_ID', 'NAME'])
export class CategoryAttribute {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Index('IDX_CAT_ATTR_CATEGORY')
    @Column({ name: 'CATEGORY_ID', type: 'int' })
    CATEGORY_ID: number;

    @Column({ name: 'NAME', type: 'varchar', length: 100 })
    NAME: string;

    @Column({
        name: 'DATA_TYPE',
        type: 'varchar',
        length: 20,
        default: AttributeDataType.TEXT,
    })
    DATA_TYPE: AttributeDataType;

    @Column({
        name: 'IS_REQUIRED',
        type: 'tinyint',
        width: 1,
        default: 0,
        transformer: {
            to: (value: boolean | number | undefined) => (value ? 1 : 0),
            from: (value: number | boolean | null) => Boolean(value),
        },
    })
    IS_REQUIRED: boolean;

    @Column({
        name: 'OPTION_SOURCE',
        type: 'varchar',
        length: 20,
        default: OptionSource.NONE,
    })
    OPTION_SOURCE: OptionSource;

    @Column({
        name: 'FIXED_OPTIONS',
        type: 'json',
        nullable: true,
    })
    FIXED_OPTIONS: string[] | null;

    @Column({ name: 'FUNCTION_NAME', type: 'varchar', length: 100, nullable: true })
    FUNCTION_NAME: string | null;

    @ManyToOne(() => Category, (category) => category.attributes, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'CATEGORY_ID', referencedColumnName: 'CATEGORY_ID' })
    category?: Category;
}
