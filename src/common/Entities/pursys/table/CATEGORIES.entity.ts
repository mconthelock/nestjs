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

@Entity({ name: 'CATEGORIES', schema: 'PURSYS', database: 'pursys' })
export class Category {
    @PrimaryGeneratedColumn({ name: 'CATEGORY_ID' })
    CATEGORY_ID: number;

    @Column({ name: 'CATEGORY_NAME', type: 'varchar', length: 255 })
    CATEGORY_NAME: string;

    @Index('IDX_CATEGORIES_PARENT')
    @Column({ name: 'PARENT_ID', type: 'int', nullable: true })
    PARENT_ID: number | null;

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
