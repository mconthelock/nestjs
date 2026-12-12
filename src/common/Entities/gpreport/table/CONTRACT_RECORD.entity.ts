import { Column, Entity, PrimaryColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_RECORD', schema: 'GPREPORT' })
export class CONTRACT_RECORD {
    @PrimaryColumn()
    CONTRACT_ID: number;

    @Column()
    CONTRACT_NO: string;

    @Column()
    NFRMNO: string;

    @Column()
    VORGNO: string;

    @Column()
    CYEAR: string;

    @Column()
    CYEAR2: string;

    @Column()
    NRUNNO: number;

    @Column()
    CONTRACT_NAME: string;

    @Column()
    CONTRACT_TYPE_ID: number;

    @Column()
    PARTY_ID: number;

    @Column()
    COMPANY_ROLE_ID: number;

    @Column()
    SIGNED_STATUS: string;

    @Column()
    RECORD_STATUS: string;

    @Column()
    CONFIDENTIALITY_LEVEL: string;

    @Column()
    AUTH_SIGN_TYPE: string;

    @Column()
    DELEGATE_NAME: string;

    @Column()
    DELEGATE_POSITION: string;

    @Column()
    DELEGATE_DATE: Date;

    @Column()
    SIGNING_DATE: Date;

    @Column()
    START_DATE: Date;

    @Column()
    END_DATE: Date;

    @Column()
    IS_NO_END_DATE: string;

    @Column()
    CONTRACT_TERM_TEXT: string;

    @Column()
    RENEWAL_TYPE: string;

    @Column()
    CONTRACT_VALUE: number;

    @Column()
    PAYMENT_TERMS: string;

    @Column()
    OWNER_EMPNO: string;

    @Column()
    OWNER_NAME: string;

    @Column()
    OWNER_SEC_CODE: string;

    @Column()
    OWNER_DEPT_CODE: string;

    @Column()
    OWNER_DIV_CODE: string;

    @Column()
    OWNER_ORG_NAME: string;

    @Column()
    STORAGE_LOCATION: string;

    @Column()
    HAS_ELEC_COPY: string;

    @Column()
    DESCRIPTION: string;

    @Column()
    APPROVED_BY: string;

    @Column()
    APPROVED_AT: Date;

    @Column()
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column()
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
