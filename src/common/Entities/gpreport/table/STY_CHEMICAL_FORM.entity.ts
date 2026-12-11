import {
    AfterLoad,
    Column,
    Entity,
    JoinColumn,
    JoinTable,
    ManyToMany,
    OneToOne,
    PrimaryColumn,
} from 'typeorm';
import { FORM } from '../../webform/table/FORM.entity';
import { STY_CHEMICAL } from './STY_CHEMICAL.entity';
import { STY_FILES } from './STY_FILES.entity';
import { STY_TYPE } from './STY_TYPE.entity';

@Entity({ name: 'STY_CHEMICAL_FORM', schema: 'GPREPORT' })
export class STY_CHEMICAL_FORM {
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
    OWNER: string;

    @Column()
    OWNERCODE: string;

    @Column()
    AMEC_SDS_ID?: number;

    @Column()
    RECEIVED_SDS_DATE?: Date;

    @Column()
    EFFECTIVE_DATE?: Date;

    @Column()
    CHEMICAL_NAME?: string;

    @Column()
    USED_FOR?: string;

    @Column()
    USED_AREA?: string;

    @Column()
    KEEPING_POINT?: string;

    @Column()
    QTY?: number;

    @Column()
    QUANTITY_KG?: number;

    @Column()
    QUANTITY_TYPE?: number;

    @Column()
    LAYOUT_FILE?: number;

    @Column()
    LAW?: string;

    @Column()
    HEALTH?: number;

    @Column()
    BEI?: string;

    @Column()
    ENVIRONMENT?: number;

    @Column()
    EVM_PARAMETER?: string;

    @Column()
    PPE?: number;

    @Column()
    PPE_EQUIPMENT?: string;

    @Column()
    SPECIAL_CONTROLLER?: number;

    @Column()
    FIRE_PROTECT?: number;

    @Column()
    FIRE_EQUIPMENT?: string;

    @Column()
    EFC_WASTE?: number;

    @Column()
    EFC_RESULT?: number;

    @Column()
    EFC_REASON?: string;

    @Column()
    PUR_INCHARGE?: string;

    @Column()
    PRODUCT_CODE?: string;

    @Column()
    SDS_FILE?: number;

    @Column()
    VENDOR?: string;

    @Column()
    VENDOR_ADDRESS?: string;

    @Column()
    VENDOR_TAX_NO?: string;

    @Column()
    HAZARDOUS?: number;

    @Column()
    CAS_NO?: string;

    @Column()
    SUBSTANCE_NAME?: string;

    @Column()
    SUBSTANCE_WEIGHT?: number;

    @Column()
    SUBSTANCE_TYPE?: number;

    @Column()
    CARCINOGENS?: number;

    @Column()
    CARCINOGENS_DETAIL?: string;

    @Column()
    CARCINOGENS_TYPE?: number;

    @Column()
    CLASS?: number;

    @Column()
    NEW_CHEMICAL?: number;

    @Column()
    FORM_TYPE?: number;

    @Column()
    USER_CREATE?: string;

    @Column()
    CREATE_DATE?: Date;

    @Column()
    VENDOR_NAME?: string;

    @Column()
    PUR_CODE?: string;

    @Column()
    REVISION?: string;

    @Column()
    USER_CONTROL?: string;

    @Column()
    REASON_CANCEL?: string;

    @Column()
    PACKING_UNIT?: string;

    @Column()
    PACKING_MATERIAL?: string;

    @Column()
    PACKING_TYPE?: string;

    @Column()
    PACKING_TYPE_OTHER?: string;

    @OneToOne(() => FORM)
    @JoinColumn({ name: 'NFRMNO', referencedColumnName: 'NFRMNO' })
    @JoinColumn({ name: 'VORGNO', referencedColumnName: 'VORGNO' })
    @JoinColumn({ name: 'CYEAR', referencedColumnName: 'CYEAR' })
    @JoinColumn({ name: 'CYEAR2', referencedColumnName: 'CYEAR2' })
    @JoinColumn({ name: 'NRUNNO', referencedColumnName: 'NRUNNO' })
    FORM?: FORM;

    @OneToOne(() => STY_CHEMICAL)
    @JoinColumn({ name: 'AMEC_SDS_ID', referencedColumnName: 'AMEC_SDS_ID' })
    MASTER?: STY_CHEMICAL;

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
    @JoinColumn({ name: 'CLASS', referencedColumnName: 'TYPE_ID' })
    CLASS_DETAIL?: STY_TYPE;

    @OneToOne(() => STY_TYPE)
    @JoinColumn({ name: 'CARCINOGENS_TYPE', referencedColumnName: 'TYPE_ID' })
    CARCINOGENS_TYPE_DETAIL?: STY_TYPE;

    // ความสัมพันธ์กับไฟล์ที่เกี่ยวข้องกับสารเคมี
    @ManyToMany(() => STY_FILES)
    @JoinTable({
        name: 'STY_FORM_FILES',
        joinColumns: [
            {
                name: 'NFRMNO',
                referencedColumnName: 'NFRMNO',
            },
            {
                name: 'VORGNO',
                referencedColumnName: 'VORGNO',
            },
            {
                name: 'CYEAR',
                referencedColumnName: 'CYEAR',
            },
            {
                name: 'CYEAR2',
                referencedColumnName: 'CYEAR2',
            },
            {
                name: 'NRUNNO',
                referencedColumnName: 'NRUNNO',
            },
        ],
        inverseJoinColumns: [
            {
                name: 'FILE_ID',
                referencedColumnName: 'FILE_ID',
            },
        ],
    })
    FILES?: STY_FILES[];

    // Property แยกตามประเภทที่ต้องการส่งให้ Frontend
    ORIGINAL_SDS?: STY_FILES; // หรือ STY_FILES | null ถ้ามีไฟล์เดียว
    TRANSLATE_SDS?: STY_FILES; // หรือ STY_FILES | null ถ้ามีไฟล์เดียว
    IMAGES?: STY_FILES[];
    LAYOUT?: STY_FILES;

    @AfterLoad()
    groupFilesByType() {
        if (!this.FILES) return;

        // 2026-12-04 คิดว่าไม่ต้อง filter เพราะตอนแรกไฟล์จะมีสถานะ 2 คือรอ approve เมื่อผ่านจะเป็น 1 แต่เมื่อ user มีการใช้งานและมีการเปลี่ยนไฟล์มันจะเป็น 0 คือเลิกใช้ หากกรองเวลาสถานะเปลี่ยนแล้วกลับมาดูฟอร์มอาจจะไม่เห็นไฟล์ที่เคยแนบมาตอน request  ที่ทำงี้เพราะจะได้ไม่เปลืองพื้นทีเก็บข้อมูล record ซ้ำซ้อนแต่คนละไอดี เพราะเมื่อ approve จบ จะไปผูกกับอีกตาราง STY_CHEMICAL_FILES ด้วย

        const activeFiles = this.FILES// this.FILES.filter((f) => f.STATUS === 2 || f.STATUS === 1);

        this.ORIGINAL_SDS =
            activeFiles.find((f) => f.TYPE_CODE === 'CHM_F_ORI') ?? null;
        this.TRANSLATE_SDS =
            activeFiles.find((f) => f.TYPE_CODE === 'CHM_F_TRANS') ?? null;
        this.IMAGES = activeFiles.filter((f) => f.TYPE_CODE === 'CHM_IMAGE');
        this.LAYOUT =
            activeFiles.find((f) => f.TYPE_CODE === 'CHM_F_LAYOUT') ?? null;

        // ลบตัวรวมทิ้งเพื่อไม่ให้ JSON ซ้ำซ้อน
        delete this.FILES;
    }
}
