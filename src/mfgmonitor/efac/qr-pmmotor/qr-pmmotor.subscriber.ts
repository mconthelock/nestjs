import { PM08_SERIAL_ACTION } from 'src/common/Entities/innovat/table/PM08_SERIAL_ACTION.entity';
import { PM08_SERIAL_NO } from 'src/common/Entities/innovat/table/PM08_SERIAL_NO.entity';
import { QRPMMOTOR_LABEL_VIEW } from 'src/common/Entities/innovat/views/QRPMMOTOR_LABEL_VIEW.entity';
import { EventSubscriber, EntitySubscriberInterface, UpdateEvent, InsertEvent, In } from 'typeorm';

@EventSubscriber()
export class QrPmmotorSubscriber implements EntitySubscriberInterface<PM08_SERIAL_ACTION> {
    listenTo() {
        return PM08_SERIAL_ACTION;
    }

    async beforeInsert(event: InsertEvent<PM08_SERIAL_ACTION>) {
        // เพิ่มจำนวนเมื่อปริ้น
        if (event.entity) {
            const data = await event.manager.findOne(PM08_SERIAL_NO, {
                where: {
                    PROD: event.entity.PROD,
                    PRI: event.entity.PRI,
                    ORD: event.entity.ORD,
                },
            });
            // 2026-12-17 ไม่ต้องใช้แล้วหากเป็นต่ำกว่า 2027 จะให้ยิงไปที่ php ตัวเดิม
            // if (!data) {
            //     const master = await event.manager.findOne(QRPMMOTOR_LABEL_VIEW, {
            //         where: {
            //             P08PROD: event.entity.PROD,
            //             P08PRI: event.entity.PRI,
            //             P08ORD: event.entity.ORD,
            //         },
            //     });
            //     await event.manager.insert(PM08_SERIAL_NO, {
            //         PROD: event.entity.PROD,
            //         PRI: event.entity.PRI,
            //         ORD: event.entity.ORD,
            //         SERIALNO: event.entity.SERIAL,
            //         USER_CREATE: event.entity.USER_PRINT,
            //         ITEM: event.entity.ITEM,
            //         TTYPE: master.P08TYPE,
            //     });
            //     return;
            // }
            await event.manager.update(
                PM08_SERIAL_NO,
                {
                    PROD: event.entity.PROD,
                    PRI: event.entity.PRI,
                    ORD: event.entity.ORD,
                },
                {
                    PRINT_QTY: data.PRINT_QTY + 1,
                },
            );
        }
    }
}
