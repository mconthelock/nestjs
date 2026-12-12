import {
    Column,
    Entity,
    JoinColumn,
    OneToOne,
    PrimaryColumn,
} from 'typeorm';
import { STY_TYPE } from './STY_TYPE.entity';
import { STY_FILES } from './STY_FILES.entity';

@Entity({ name: 'STY_CHEMICAL_SECDETAIL', schema: 'GPREPORT' })
export class STY_CHEMICAL_SECDETAIL {
    @PrimaryColumn()
    OWNER: string;

    @PrimaryColumn()
    OWNERCODE: string;

    @PrimaryColumn()
    AMEC_SDS_ID: number;

    @Column()
    QUANTITY_KG: number;

    @Column()
    QUANTITY_TYPE: number;

    @Column()
    LAYOUT_FILE: number;

    @Column()
    LAW: string;

    @Column()
    HEALTH: number;

    @Column()
    BEI: string;

    @Column()
    ENVIRONMENT: number;

    @Column()
    EVM_PARAMETER: string;

    @Column()
    PPE: number;

    @Column()
    PPE_EQUIPMENT: string;

    @Column()
    SPECIAL_CONTROLLER: number;

    @Column()
    FIRE_EQUIPMENT: string;

    @Column()
    EFC_WASTE: number;

    @Column()
    EFC_RESULT: number;

    @Column()
    EFC_REASON: string;

    @Column()
    PUR_CODE: string;

    @Column()
    SDS_FILE: number;

    @Column()
    VENDOR: string;

    @Column()
    VENDOR_ADDRESS: string;

    @Column()
    VENDOR_TAX_NO: string;

    @Column()
    HAZARDOUS: number;

    @Column()
    CAS_NO: string;

    @Column()
    SUBSTANCE_NAME: string;

    @Column()
    SUBSTANCE_WEIGHT: number;

    @Column()
    SUBSTANCE_TYPE: number;

    @Column()
    CARCINOGENS: number;

    @Column()
    CARCINOGENS_DETAIL: string;

    @Column()
    CARCINOGENS_TYPE: number;

    @Column()
    PACKING_UNIT?: string;

    @Column()
    PACKING_MATERIAL?: string;

    @Column()
    PACKING_TYPE?: string;

    @Column()
    PACKING_TYPE_OTHER?: string;

    @OneToOne(() => STY_FILES)
    @JoinColumn({ name: 'LAYOUT_FILE', referencedColumnName: 'FILE_ID' })
    LAYOUT?: STY_FILES;

    @OneToOne(() => STY_TYPE)
    @JoinColumn({ name: 'PACKING_UNIT', referencedColumnName: 'TYPE_ID' })
    PACKING_UNIT_DETAIL?: STY_TYPE;

    @OneToOne(() => STY_TYPE)
    @JoinColumn({ name: 'PACKING_MATERIAL', referencedColumnName: 'TYPE_ID' })
    PACKING_MATERIAL_DETAIL?: STY_TYPE;

    @OneToOne(() => STY_TYPE)
    @JoinColumn({ name: 'PACKING_TYPE', referencedColumnName: 'TYPE_ID' })
    PACKING_TYPE_DETAIL?: STY_TYPE;

    @OneToOne(() => STY_TYPE)
    @JoinColumn({ name: 'CARCINOGENS_TYPE', referencedColumnName: 'TYPE_ID' })
    CARCINOGENS_TYPE_DETAIL?: STY_TYPE;
}
