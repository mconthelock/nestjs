import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS, REDIS_SUB } from '../redis/redis.provider';
import { resetRedisLoggingConfig, setRedisLoggingConfig } from './redis-logging.policy';

@Injectable()
export class RedisLogConfigService implements OnModuleInit, OnModuleDestroy {
    private readonly configKey = process.env.LOGGER_REDIS_KEY || 'api:logger:config';
    private readonly configChannel = `__keyspace@${process.env.REDIS_DB || 0}__:${this.configKey}`;
    private refreshTimer?: NodeJS.Timeout;
    private refreshPromise?: Promise<void>;
    private lastErrorMessage?: string;

    constructor(
        @Inject(REDIS) private readonly redis: Redis,
        @Inject(REDIS_SUB) private readonly redisSub: Redis,
    ) {}

    private readonly onConfigChanged = (channel: string, event: string): void => {
        if (channel !== this.configChannel) return;

        if (event === 'expired' || event === 'del') {
            resetRedisLoggingConfig();
        } else {
            // JSON.SET และการเปลี่ยนค่าอื่นของ key นี้ให้อ่าน config ล่าสุดทันที
            void this.refresh();
        }
    };

    onModuleInit(): void {
        // เริ่มอ่าน config โดยไม่รอ Redis เพื่อไม่ให้แอป start ค้างเมื่อ Redis ใช้งานไม่ได้
        // จนกว่าจะอ่านสำเร็จครั้งแรก policy จะยังปิด debug log อยู่
        void this.refresh();
        void this.subscribe();

        // Pub/Sub จัดการการเปลี่ยนค่าและ TTL แล้ว polling นี้เป็นเพียง fallback
        // กัน event หลุดระหว่าง reconnect; เปลี่ยนช่วงเวลาได้ด้วย LOGGER_CONFIG_REFRESH_MS
        const configuredInterval = Number(process.env.LOGGER_CONFIG_REFRESH_MS);
        const refreshInterval =
            Number.isFinite(configuredInterval) && configuredInterval >= 1000
                ? configuredInterval
                : 60000;

        this.refreshTimer = setInterval(() => void this.refresh(), refreshInterval);
        this.refreshTimer.unref();
    }

    onModuleDestroy(): void {
        if (this.refreshTimer) clearInterval(this.refreshTimer);
        this.redisSub.off('message', this.onConfigChanged);
        void this.redisSub.unsubscribe(this.configChannel).catch(() => undefined);
    }

    private async subscribe(): Promise<void> {
        // Redis ต้องเปิด keyspace notifications เช่น CONFIG SET notify-keyspace-events KEA
        // ฟังเฉพาะ channel ของ configKey: JSON.SET จะโหลดใหม่ ส่วน expired/del จะเคลียร์ config
        // ใช้ listener เฉพาะของ logger บน REDIS_SUB โดยไม่ยุ่งกับ channel ของ Socket.IO
        try {
            this.redisSub.on('message', this.onConfigChanged);
            await this.redisSub.subscribe(this.configChannel);
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.warn(
                `[RedisLogConfig] Subscription failed; using fallback polling: ${message}`,
            );
        }
    }

    async refresh(): Promise<void> {
        // หาก interval ก่อนหน้ายังอ่านไม่เสร็จ ให้ใช้ Promise เดิม ไม่เปิด request ซ้ำไปที่ Redis
        if (this.refreshPromise) return this.refreshPromise;

        this.refreshPromise = this.loadConfig().finally(() => {
            this.refreshPromise = undefined;
        });
        return this.refreshPromise;
    }

    private async loadConfig(): Promise<void> {
        try {
            // key ต้องเป็น RedisJSON; JSON.GET คืนค่าเป็น JSON string จึงต้อง parse ก่อนใช้งาน
            // เปลี่ยนชื่อ key ได้ด้วย LOGGER_REDIS_KEY
            const rawConfig = (await this.redis.call('JSON.GET', this.configKey)) as string | null;

            if (rawConfig === null) {
                // key หายหรือ TTL หมดอายุ = ปิด debug log ทันที
                resetRedisLoggingConfig();
            } else {
                // schema ถูกต้องจึงจะแทนค่าปัจจุบัน หากผิดจะเข้า catch และใช้ค่าล่าสุดต่อ
                const config = JSON.parse(rawConfig);
                setRedisLoggingConfig(config);
            }

            this.lastErrorMessage = undefined;
        } catch (error) {
            // Redis ล่ม, timeout, JSON เสีย หรือ schema ผิด: เก็บ config ล่าสุดไว้ ไม่ reset
            // ถ้ายังไม่เคยอ่านสำเร็จ ค่าล่าสุดจะเป็นค่าเริ่มต้นที่ปิด debug log อยู่แล้ว
            const message = error instanceof Error ? error.message : String(error);
            // แสดง warning เฉพาะเมื่อข้อความเปลี่ยน เพื่อไม่ให้ interval สร้าง warning ซ้ำทุกรอบ
            if (message !== this.lastErrorMessage) {
                console.warn(`[RedisLogConfig] Using last known config: ${message}`);
                this.lastErrorMessage = message;
            }
        }
    }
}
