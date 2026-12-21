import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { ISUAT_REQUEST } from './ISUAT_REQUEST.entity';

@Entity({ name: 'ISUAT_TESTER', schema: 'WEBFORM', database: 'webform' })
export class ISUAT_TESTER {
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

    @PrimaryColumn()
    TESTER_EMPNO: string;

    @Column({ default: 'PENDING' })
    TEST_STATUS: string;

    @Column({ nullable: true })
    CHECKED_AT: Date;

    @Column({ nullable: true })
    REMARK: string;

    @Column({ nullable: true })
    CREATED_AT: Date;

    @ManyToOne(() => ISUAT_REQUEST, (uat) => uat.testers)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    uat: ISUAT_REQUEST;

    @ManyToOne(() => User)
    @JoinColumn([{ name: 'TESTER_EMPNO', referencedColumnName: 'SEMPNO' }])
    testerInfo: User;
}
