import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'PCDETAIL', schema: 'SWRULE', database: 'SWRULE' })
export class PCDETAIL {
    @PrimaryColumn()
    PC_ID: string;

    @Column({ nullable: true })
    PC_NAME: string | null;

    @Column({ nullable: true })
    NET_NAME: string | null;

    @Column({ nullable: true })
    LINK_DIV: string | null;

    @Column({ nullable: true })
    LINK_DEP: string | null;

    @Column({ nullable: true })
    LINK_SEC: string | null;

    @Column({ nullable: true })
    PC_INCH: string | null;

    @Column({ nullable: true })
    PC_CONTRL: string | null;

    @Column({ nullable: true })
    PC_BRA: string | null;

    @Column({ nullable: true })
    PC_MODEL: string | null;

    @Column({ nullable: true })
    PC_SN: string | null;

    @Column({ nullable: true })
    PC_MAKER: string | null;

    @Column({ nullable: true })
    PC_SALE: string | null;

    @Column({ nullable: true })
    LAST_UPDATE: string | null;

    @Column({ nullable: true })
    LAST_UPBY: string | null;

    @Column({ nullable: true })
    ISSUE_DATE: string | null;

    @Column({ nullable: true })
    WARF_DATE: string | null;

    @Column({ nullable: true })
    WART_DATE: string | null;

    @Column({ nullable: true })
    PO_NO: string | null;

    @Column({ nullable: true })
    LEAS_NO: string | null;

    @Column({ nullable: true })
    HIR_NO: string | null;

    @Column({ nullable: true })
    MAIN_BRA: string | null;

    @Column({ nullable: true })
    MAIN_MODEL: string | null;

    @Column({ nullable: true })
    CPU_BRA: string | null;

    @Column({ nullable: true })
    CPU_MODEL: string | null;

    @Column({ nullable: true })
    CPU_SPD: string | null;

    @Column({ nullable: true })
    RAM_TYP: string | null;

    @Column({ nullable: true })
    RAM_SPD: string | null;

    @Column({ nullable: true })
    RAM_CAP: string | null;

    @Column({ nullable: true })
    CACH_IN: string | null;

    @Column({ nullable: true })
    CACH_EX: string | null;

    @Column({ nullable: true })
    DISP_BRA: string | null;

    @Column({ nullable: true })
    DISP_MODEL: string | null;

    @Column({ nullable: true })
    DISP_VRAM: string | null;

    @Column({ nullable: true })
    SND_BRA: string | null;

    @Column({ nullable: true })
    SND_MODEL: string | null;

    @Column({ nullable: true })
    LAN_BRA: string | null;

    @Column({ nullable: true })
    LAN_MODEL: string | null;

    @Column({ nullable: true })
    LAN_BUS: string | null;

    @Column({ nullable: true })
    LAN_SPD: string | null;

    @Column({ nullable: true })
    LAN_PORT: string | null;

    @Column({ nullable: true })
    IP_ADDR: string | null;

    @Column({ nullable: true })
    PHY_ADDR: string | null;

    @Column({ nullable: true })
    HD_BRA: string | null;

    @Column({ nullable: true })
    HD_TYPE: string | null;

    @Column({ nullable: true })
    HD_SPD: string | null;

    @Column({ nullable: true })
    HD_CAP: string | null;

    @Column({ nullable: true })
    CD_BRA: string | null;

    @Column({ nullable: true })
    CD_BUS: string | null;

    @Column({ nullable: true })
    CD_SPD: string | null;

    @Column({ nullable: true })
    FD: string | null;

    @Column({ nullable: true })
    SPK_BRA: string | null;

    @Column({ nullable: true })
    SPK_TYPE: string | null;

    @Column({ nullable: true })
    TAPE_BRA: string | null;

    @Column({ nullable: true })
    TAPE_BUS: string | null;

    @Column({ nullable: true })
    TAPE_SPD: string | null;

    @Column({ nullable: true })
    LINK_MON: string | null;

    @Column({ nullable: true })
    LINK_UPS: string | null;

    @Column({ nullable: true })
    LINK_PRN: string | null;

    @Column({ nullable: true })
    WAR_KEEP: string | null;

    @Column({ nullable: true })
    MAN_KEEP: string | null;

    @Column({ nullable: true })
    OTHER: string | null;

    @Column({ nullable: true })
    ASSET_NO: string | null;

    @Column({ nullable: true })
    DSP_400: string | null;

    @Column({ nullable: true })
    LINK_MON1: string | null;

    @Column({ nullable: true })
    SEMPNO: string | null;

    @Column({ nullable: true })
    UID_ID: string | null;

    @Column({ nullable: true })
    CSTATUS: string | null;
}
