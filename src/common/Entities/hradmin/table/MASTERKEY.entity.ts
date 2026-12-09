import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({
    name: 'MASTERKEY',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class Masterkey {
    @PrimaryColumn()
    KEY_OWNER: string;

    @Column()
    KEY_CODE: string;

    @Column()
    KEY_ROLE: string;

    @Column()
    KEY_GROUP: string;

    @Column()
    KEY_EXPIRE: Date;

    // สามารถเพิ่มความสัมพันธ์ของข้อมูลได้ที่นี่
    // ตัวอย่าง:
    // @ManyToOne(() => User, user => user.posts)
    // user: User;
}
