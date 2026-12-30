import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    JoinColumn,
    ManyToOne,
    OneToMany,
    Index,
} from 'typeorm';
import { CategoryAttribute } from './CATEGORY_ATTRIBUTES.entity';

export function normalizeCategoryOwners(
    value: string[] | string | null | undefined,
): string[] | null {
    if (value === null || value === undefined) return null;
    const rawList = Array.isArray(value)
        ? value
        : String(value).split(',');
    const cleaned = Array.from(
        new Set(
            rawList
                .map((item) => String(item ?? '').trim())
                .filter((item) => item.length > 0)
                .map((item) => (item.toUpperCase() === 'ALL' ? 'ALL' : item)),
        ),
    );
    if (cleaned.length === 0) return null;
    if (cleaned.includes('ALL')) return ['ALL'];
    return cleaned;
}

@Entity({ name: 'CATEGORIES', schema: 'PURSYS', database: 'pursys' })
export class Category {
    @PrimaryGeneratedColumn({ name: 'CATEGORY_ID' })
    CATEGORY_ID: number;

    @Column({ name: 'CATEGORY_NAME', type: 'varchar', length: 255 })
    CATEGORY_NAME: string;

    @Index('IDX_CATEGORIES_PARENT')
    @Column({ name: 'PARENT_ID', type: 'int', nullable: true })
    PARENT_ID: number | null;

    @Column({
        name: 'OWNERS',
        type: 'varchar',
        length: 1000,
        nullable: true,
        transformer: {
            to: (value: string[] | string | null | undefined): string | null => {
                const normalized = normalizeCategoryOwners(value);
                return normalized ? normalized.join(',') : null;
            },
            from: (value: string | string[] | null | undefined): string[] | null =>
                normalizeCategoryOwners(value),
        },
    })
    OWNERS: string[] | null;

    @ManyToOne(() => Category, (category) => category.children, {
        nullable: true,
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'PARENT_ID', referencedColumnName: 'CATEGORY_ID' })
    parent?: Category | null;

    @OneToMany(() => Category, (category) => category.parent)
    children?: Category[];

    @OneToMany(() => CategoryAttribute, (attr) => attr.category, {
        cascade: true,
    })
    attributes?: CategoryAttribute[];
}
