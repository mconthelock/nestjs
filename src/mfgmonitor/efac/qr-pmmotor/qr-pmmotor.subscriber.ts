import { PM08_SERIAL_ACTION } from 'src/common/Entities/innovat/table/PM08_SERIAL_ACTION.entity';
import { PM08_SERIAL_NO } from 'src/common/Entities/innovat/table/PM08_SERIAL_NO.entity';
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
            await event.manager.update(
                PM08_SERIAL_NO,
                {
                    PROD: event.entity.PROD,
                    PRI: event.entity.PRI,
                    ORD: event.entity.ORD,
                },
                {
                    PRINT_QTY: data.PRINT_QTY + 1
                },  
            );
        }
    }
}
