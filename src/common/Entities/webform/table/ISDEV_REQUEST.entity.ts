import {
    Column,
    Entity,
    PrimaryColumn,
    JoinColumn,
    ManyToOne,
    OneToMany,
    ManyToMany,
    OneToOne,
} from 'typeorm';

import { ISDEV_CATEGORY } from './ISDEV_CATEGORY.entity';
import { ISDEV_OBJECTIVE } from './ISDEV_OBJECTIVE.entity';
import { ISDEV_STATUS } from './ISDEV_STATUS.entity';
import { ISDEV_TYPE } from './ISDEV_TYPE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { ISDEV_DEVELOPER } from './ISDEV_DEVELOPER.entity';
import { IS_FILE } from './IS_FILE.entity';
import { FORM } from './FORM.entity';
import { ISDEV_BENEFIT } from './ISDEV_BENEFIT.entity';
import { ISDEV_MANHOURS } from './ISDEV_MANHOURS.entity';
import { ISDEV_INVESTMENT } from './ISDEV_INVESTMENT.entity';

@Entity({ name: 'ISDEV_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISDEV_REQUEST {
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

    @Column()
    OBJECTIVE: number;

    @Column()
    OBJECTIVE_OTHER: string;

    @Column()
    CATEGORY: number;

    @Column()
    JOBTYPE: number;

    @Column()
    STATUS: number;

    @Column()
    PLANYEAR: number;

    @Column()
    SYSTEMNAME: string;

    @Column()
    TITLE: string;

    @Column()
    REQ_ORG: string;

    @Column()
    REQ_PIC: string;

    @Column()
    REQ_DATE: Date;

    @Column()
    SPEC_CONFIRM_PLAN: Date;

    @Column()
    SPEC_CONFIRM_ACTUAL: Date;

    @Column()
    DEV_START_PLAN: Date;

    @Column()
    DEV_END_PLAN: Date;

    @Column()
    DEV_START_ACTUAL: Date;

    @Column()
    DEV_END_ACTUAL: Date;

    @Column()
    PURPOSE: string;

    @Column()
    CURRENT_WORKFLOW: string;

    @Column()
    EXPECTED_WORKFLOW: string;

    @Column()
    IS_ITGC: string;

    @Column()
    AS400: string;

    @Column()
    WINDOWS: string;

    @OneToOne(() => FORM)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    form: FORM;

    @OneToOne(() => ISDEV_CATEGORY)
    @JoinColumn([{ name: 'CATEGORY', referencedColumnName: 'CATEGORY_ID' }])
    category: ISDEV_CATEGORY;

    @OneToOne(() => ISDEV_TYPE)
    @JoinColumn([{ name: 'JOBTYPE', referencedColumnName: 'TYPE_ID' }])
    type: ISDEV_TYPE;

    @OneToOne(() => ISDEV_OBJECTIVE)
    @JoinColumn([{ name: 'OBJECTIVE', referencedColumnName: 'OBJ_ID' }])
    objective: ISDEV_OBJECTIVE;

    @OneToOne(() => ISDEV_STATUS)
    @JoinColumn([{ name: 'STATUS', referencedColumnName: 'STATUS_ID' }])
    status: ISDEV_STATUS;

    @OneToOne(() => User)
    @JoinColumn([{ name: 'REQ_PIC', referencedColumnName: 'SEMPNO' }])
    requester: User;

    @OneToMany(() => ISDEV_DEVELOPER, (dev) => dev.request)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    developers: ISDEV_DEVELOPER[];

    @OneToMany(() => IS_FILE, (file) => file.devreq)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    files: IS_FILE[];

    @OneToMany(() => ISDEV_BENEFIT, (benf) => benf.request)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    benefits: ISDEV_BENEFIT[];

    @OneToMany(() => ISDEV_MANHOURS, (man) => man.request)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    manhours: ISDEV_MANHOURS[];

    @OneToMany(() => ISDEV_INVESTMENT, (invest) => invest.request)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    investments: ISDEV_INVESTMENT[];
}
