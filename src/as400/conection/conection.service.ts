import { Injectable, OnModuleInit } from '@nestjs/common';
import * as odbc from 'odbc';

@Injectable()
export class ConectionService {
    private connection: odbc.Connection | null = null;
    private connectPromise: Promise<odbc.Connection> | null = null;

    private getConnectionConfig(): string {
        const dsn = process.env.AS400_ODBC_DSN;
        if (dsn) {
            return `DSN=${dsn};UID=${process.env.AS400_USER || ''};PWD=${process.env.AS400_PASSWORD || ''}`;
        }

        const driver = process.env.AS400_ODBC_DRIVER || 'iSeries Access ODBC Driver';
        const system = process.env.AS400_HOST || 'AMEC400';
        const uid = process.env.AS400_USER || 'OGGUSER';
        const pwd = process.env.AS400_PASSWORD || 'OGGUSER';

        return `DRIVER={${driver}};SYSTEM=${system};UID=${uid};PWD=${pwd}`;
    }

    async onModuleInit() {
        try {
            await this.connect();
        } catch (error) {
            // Do not crash app startup if AS400 is temporarily unavailable.
            console.error(
                '⚠️ AS400 initial connection failed. The app will continue and retry on demand.',
                {
                    message: error?.message,
                    odbcErrors: error?.odbcErrors,
                },
            );
        }
    }

    async onModuleDestroy() {
        await this.close();
    }

    private async connect(): Promise<odbc.Connection> {
        if (this.connectPromise) {
            return this.connectPromise;
        }

        this.connectPromise = (async () => {
            try {
                const conn = await odbc.connect(this.getConnectionConfig());
                this.connection = conn;
                console.log('✅ Connected to IBM AS400');
                return conn;
            } catch (error) {
                console.error('❌ Connection failed:', error);
                this.connection = null;
                throw error;
            } finally {
                this.connectPromise = null;
            }
        })();

        return this.connectPromise;
    }

    private async ensureConnection(): Promise<odbc.Connection> {
        if (!this.connection) {
            console.log('🔄 No connection, attempting to connect...');
            return await this.connect();
        }

        // ทดสอบ connection อย่างง่าย
        try {
            const currentConn = this.connection;
            await currentConn.query('SELECT 1 FROM SYSIBM.SYSDUMMY1');
            return currentConn;
        } catch (error) {
            console.log('🔄 Connection test failed, reconnecting...');
            this.connection = null;
            return await this.connect();
        }
    }

    async runQuery(sql: string, parameters: (string | number)[] = []): Promise<any[]> {
        const maxRetries = 2;
        let lastError: any;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                const conn = await this.ensureConnection();
                const result = await conn.query(sql, parameters);
                return result;
            } catch (err) {
                lastError = err;

                // Log error details เพื่อ debug
                console.error(`❌ Query error (attempt ${attempt}/${maxRetries}):`, {
                    message: err?.message,
                    name: err?.name,
                    stack: err?.stack,
                    odbcErrors: err?.odbcErrors,
                    allKeys: Object.keys(err || {}),
                });

                // ลอง reconnect ทุกครั้งที่ query error และยังมี retry เหลือ
                if (attempt < maxRetries) {
                    console.log(`🔄 Reconnecting and retrying (${attempt + 1}/${maxRetries})...`);
                    this.connection = null;
                    await new Promise((resolve) => setTimeout(resolve, 1000)); // รอ 1 วินาที
                    continue;
                }

                break;
            }
        }

        throw lastError;
    }

    async withTransaction<T>(work: (connection: odbc.Connection) => Promise<T>): Promise<T> {
        const connection = await odbc.connect(this.getConnectionConfig());
        try {
            await connection.beginTransaction();
            const result = await work(connection);
            await connection.commit();
            return result;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            await connection.close();
        }
    }

    async close() {
        if (this.connection) {
            try {
                await this.connection.close();
                console.log('🔌 Connection closed');
            } catch (error) {
                console.log('⚠️ Error closing connection:', error?.message);
            } finally {
                this.connection = null;
            }
        }
    }

    async reconnect(): Promise<void> {
        await this.close();
        await this.connect();
    }

    isConnected(): boolean {
        return this.connection !== null && this.connectPromise === null;
    }
}
