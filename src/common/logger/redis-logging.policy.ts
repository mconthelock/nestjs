import * as winston from 'winston';
import { requestContext, RequestContextData } from './request-context';

export interface RedisLoggingConfig {
    enabled: boolean;
    routes: string[];
}

const disabledConfig: RedisLoggingConfig = {
    enabled: false,
    routes: [],
};

// ใช้ค่าใน memory ระหว่าง request เพื่อให้ Winston filter อ่านแบบ synchronous
// และไม่ต้องเรียก Redis ทุกครั้งที่มี log ค่าเริ่มต้นปิดไว้ก่อนจนกว่าจะอ่าน Redis สำเร็จ
let currentConfig: RedisLoggingConfig = { ...disabledConfig };

export function setRedisLoggingConfig(value: unknown): void {
    // ตรวจ schema ก่อนเปลี่ยนค่า เพื่อไม่ให้ config ที่ผิดทำลายค่าล่าสุดที่ยังใช้งานได้
    // ตัวอย่าง: { enabled: true, routes: ['POST /safety/chemical/master'] }

    if (!isRedisLoggingConfig(value)) {
        throw new Error('Redis logging config must contain enabled: boolean and routes: string[]');
    }

    currentConfig = {
        enabled: value.enabled,
        routes: [...value.routes],
    };
}

export function resetRedisLoggingConfig(): void {
    currentConfig = { ...disabledConfig };
}

function isRedisLoggingConfig(value: unknown): value is RedisLoggingConfig {
    if (!value || typeof value !== 'object') return false;

    const config = value as Partial<RedisLoggingConfig>;
    return typeof config.enabled === 'boolean' && isNonEmptyStringArray(config.routes);
}

function isNonEmptyStringArray(value: unknown): value is string[] {
    return (
        Array.isArray(value) &&
        value.every((item) => typeof item === 'string' && item.trim().length > 0)
    );
}

// รูปแบบ route ที่รองรับ:
// '*'                         = ทุก request
// 'POST /safety/chemical/master' = ระบุทั้ง method และ path
// '/safety/chemical/master'      = ทุก method ของ path นี้
// 'POST /safety/chemical/*'      = prefix matching สำหรับ method ที่ระบุ
function matchesRoute(patterns: string[], context: RequestContextData): boolean {
    if (!context.path) return false;

    return patterns.some((configuredPattern) => {
        const pattern = configuredPattern.trim();
        if (pattern === '*') return true;

        const separatorIndex = pattern.indexOf(' ');
        const methodPattern =
            separatorIndex === -1 ? '*' : pattern.slice(0, separatorIndex).toUpperCase();
        const pathPattern =
            separatorIndex === -1 ? pattern : pattern.slice(separatorIndex + 1).trim();

        if (methodPattern !== '*' && methodPattern !== context.method?.toUpperCase()) {
            return false;
        }
        if (pathPattern === '*') return true;
        if (!pathPattern.startsWith('/')) return false;

        if (pathPattern.endsWith('*')) {
            return context.path.startsWith(pathPattern.slice(0, -1));
        }

        return context.path === pathPattern;
    });
}

export function shouldWriteRedisControlledLog(
    info: { level?: unknown; logType?: unknown },
    context: RequestContextData | undefined = requestContext.getStore(),
): boolean {
    // policy นี้ใช้กับ debug transport เท่านั้น จึงรับเฉพาะ log ที่ระบุ logType: 'debug'
    // requestContext มี method/path ของ request ปัจจุบัน; log นอก request จะไม่ถูกเขียนที่นี่
    if (!currentConfig.enabled || info.logType !== 'debug') return false;

    return context !== undefined && matchesRoute(currentConfig.routes, context);
}

// แนบ endpoint ต้นทางให้ debug log อัตโนมัติ โดยไม่ต้องส่ง method/path ซ้ำในแต่ละ service
// ใช้ชื่อ endpoint แทน method/url เพื่อไม่ให้ถูกตีความเป็น HTTP Request summary ใน log viewer
export const addRequestEndpoint = winston.format((info) => {
    const context = requestContext.getStore();
    if (context?.method && context.path) {
        info.endpoint = { method: context.method, path: context.path };
    }
    return info;
});

// Winston จะเขียน log เมื่อ format คืน info และตัด log ทิ้งเมื่อคืน false
export const redisLoggingFilter = winston.format((info) =>
    shouldWriteRedisControlledLog(info) ? info : false,
);
