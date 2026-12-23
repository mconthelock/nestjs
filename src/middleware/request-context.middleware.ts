// middleware/request-context.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { requestContext } from '../common/logger/request-context';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
    use(req: Request & { requestId?: string }, res: Response, next: NextFunction) {
        const id = req.requestId || 'no-request-id';
        // เก็บ method/path ไว้ใน AsyncLocalStorage ให้ Redis logging policy ตรวจ route
        // ของ log ที่เกิดระหว่าง request นี้ได้ โดยไม่ต้องส่ง req ผ่านทุก service
        // req.path ใน Nest middleware อาจเป็น '/' เพราะ middleware ถูก mount ไว้แล้ว
        // ใช้ originalUrl เพื่อให้ได้ path เต็ม และตัด query string ก่อนเทียบกับ routes ใน Redis
        const path = (req.originalUrl || req.url).split('?', 1)[0];
        requestContext.run({ requestId: id, method: req.method, path }, () => {
            next();
        });
    }
}
