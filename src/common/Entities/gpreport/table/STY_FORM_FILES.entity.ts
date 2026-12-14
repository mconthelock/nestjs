import { Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'STY_FORM_FILES', schema: 'GPREPORT' })
export class STY_FORM_FILES {
    @PrimaryColumn()
    FILE_ID: number;

    @PrimaryColumn()
    NFRMNO: number;

    @PrimaryColumn()
    VORGNO: string;

    @PrimaryColumn()
    CYEAR: string;

    @PrimaryColumn()
    CYEAR2: string;

    @PrimaryColumn()
    NRUNNO: number;
}
