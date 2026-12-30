import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    OneToMany,
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import { QuotationItem } from './QUOTATION_ITEMS.entity';

export enum QuotationStatus {
    DRAFT = 'DRAFT',
    PENDING = 'PENDING',
    APPROVED = 'APPROVED',
    REJECTED = 'REJECTED',
    EXPIRED = 'EXPIRED',
}

@Entity({ name: 'QUOTATIONS', schema: 'PURSYS', database: 'pursys' })
@Unique('UK_QUOTATION_NO_VENDOR', ['QUOTATION_NO', 'VENDOR_CODE'])
export class Quotation {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'QUOTATION_NO', type: 'varchar', length: 100 })
    QUOTATION_NO: string;

    @Index('IDX_QUOTATIONS_VENDOR')
    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 50 })
    VENDOR_CODE: string;

    @Column({ name: 'VENDOR_NAME', type: 'varchar', length: 255, nullable: true })
    VENDOR_NAME: string | null;

    @Column({ name: 'QUOTATION_DATE', type: 'date' })
    QUOTATION_DATE: string;

    @Column({ name: 'VALID_FROM', type: 'date' })
    VALID_FROM: string;

    @Column({ name: 'VALID_TO', type: 'date' })
    VALID_TO: string;

    @Index('IDX_QUOTATIONS_STATUS')
    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 20,
        default: QuotationStatus.DRAFT,
    })
    STATUS: QuotationStatus;

    @Column({ name: 'APPROVED_BY', type: 'varchar', length: 100, nullable: true })
    APPROVED_BY: string | null;

    @Column({ name: 'APPROVED_AT', type: 'timestamp', nullable: true })
    APPROVED_AT: Date | null;

    @Column({ name: 'DOCUMENT_URL', type: 'varchar', length: 500, nullable: true })
    DOCUMENT_URL: string | null;

    @Column({ name: 'REMARKS', nullable: true })
    REMARKS: string | null;

    @Column({ name: 'CREATED_BY', type: 'varchar', length: 50, nullable: true })
    CREATED_BY?: string | null;

    @Index('IDX_QUOTATIONS_DEPT')
    @Column({ name: 'DEPT_CODE', type: 'varchar', length: 50, nullable: true })
    DEPT_CODE?: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @OneToMany(() => QuotationItem, (item) => item.quotation, {
        cascade: true,
    })
    items?: QuotationItem[];
}
