import { Module } from '@nestjs/common';
import { PerformanceLoggerProvider } from './performance-logger.provider';
import { LoggerController } from './logger.controller';
import { LoggerService } from './logger.service';
import { RedisLogConfigService } from './redis-log-config.service';
import { RedisModule } from '../redis/redis.module';

@Module({
    // ใช้ Redis client เดิมจาก RedisModule และให้ RedisLogConfigService โหลด config ตอนเริ่มแอป
    imports: [RedisModule],
    controllers: [LoggerController],
    providers: [LoggerService, PerformanceLoggerProvider, RedisLogConfigService],
})
export class LoggerModule {}
