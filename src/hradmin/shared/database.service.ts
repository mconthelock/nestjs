import {
    HttpException,
    Injectable,
    InternalServerErrorException,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as oracledb from 'oracledb';
import * as crypto from 'crypto';
import { Masterkey } from '../../common/Entities/hradmin/table/MASTERKEY.entity';

@Injectable()
export class DatabaseService {
    private readonly algorithm = 'aes-256-cbc';
    private readonly keyHex = process.env.MASTER_DECRYPTION_KEY;
    private readonly ivHex = process.env.MASTER_DECRYPTION_IV;

    // ตัวแปร 2 ตัวนี้ต้องเป็น Buffer
    private readonly key: Buffer;
    private readonly iv: Buffer;

    constructor(
        @InjectDataSource('datacenterConnection')
        private ds: DataSource,
        // private keys: MasterkeyService,
    ) {
        if (!this.keyHex || !this.ivHex) {
            throw new Error('MASTER_DECRYPTION_KEY and MASTER_DECRYPTION_IV must be set in .env');
        }

        this.key = Buffer.from(this.keyHex, 'hex');
        this.iv = Buffer.from(this.ivHex, 'hex');

        if (this.key.length !== 32) {
            throw new Error('MASTER_DECRYPTION_KEY must be a 64-character hex string (32 bytes)');
        }
        if (this.iv.length !== 16) {
            // <-- IV ต้องยาว 16 bytes
            throw new Error('MASTER_DECRYPTION_IV must be a 32-character hex string (16 bytes)');
        }
    }

    async getMasterKey() {
        const masterKeyRepo = this.ds.getRepository(Masterkey);
        return await masterKeyRepo.find();
    }

    //: Promise<{ user: string; pass: string; passkey?: string; admin?: string }>
    async getHrAdminCredentials(credentials: string) {
        try {
            const decryptedCreds = this.decrypt(credentials);
            const [pinuser] = decryptedCreds.split(':');
            const masterKeys = await this.getMasterKey();
            const matchedKey = masterKeys.find((k) => k.KEY_OWNER === pinuser);

            if (!matchedKey) {
                throw new Error('Master key "HRADMIN_CREDS" not found.');
            }
            const credential = matchedKey.KEY_CODE;

            const decryptedCredsMaster = this.decrypt(credential);
            const [user, pinpass, passcode, pdfpass, userAdmin, userPassword] =
                decryptedCredsMaster.split(':');

            let admin = process.env.HRADMIN_DB_USER?.trim();
            let password = process.env.HRADMIN_DB_PASSWORD?.trim();

            if (!admin || !password) {
                const systemKey = masterKeys.find((k) => k.KEY_OWNER === 'SYSTEM');
                if (systemKey?.KEY_CODE) {
                    const [, , , , systemAdmin, systemPassword] = this.decrypt(
                        systemKey.KEY_CODE,
                    ).split(':');
                    admin = admin || systemAdmin;
                    password = password || systemPassword;
                }
            }

            admin = admin || userAdmin;
            password = password || userPassword;

            return { user, pinpass, passcode, pdfpass, admin, password };
        } catch (error) {
            console.error('Failed to get or decrypt HR admin credentials:', error);
            throw new InternalServerErrorException('Could not retrieve master credentials.');
        }
    }

    //: Promise<{ hrAdminDataSource: DataSource; conn: oracledb.Connection }>
    async createConnection(credentials: any, entities: any[] = [Masterkey]) {
        const { admin, password, passcode } = await this.getHrAdminCredentials(credentials);
        const { hrAdminDataSource, conn } = await this.createConnectionWithCredentials(
            admin,
            password,
            entities,
        );

        return { hrAdminDataSource, conn, passcode };
    }

    async createConnectionWithCredentials(
        admin: string,
        password: string,
        entities: any[] = [Masterkey],
    ) {
        const cfg = this.ds.options as any;
        const isOracle = cfg.type === 'oracle';
        const dataSourceOptions: any = isOracle
            ? {
                  type: cfg.type,
                  connectString: cfg.connectString,
                  extra: cfg.extra,
                  username: admin,
                  password: password,
                  entities,
              }
            : {
                  type: cfg.type,
                  host: cfg.host,
                  port: cfg.port,
                  database: cfg.database,
                  extra: cfg.extra,
                  username: admin,
                  password: password,
                  entities,
              };

        const hrAdminDataSource = new DataSource(dataSourceOptions);
        await hrAdminDataSource.initialize();

        let conn: oracledb.Connection | null = null;
        if (isOracle) {
            conn = await oracledb.getConnection({
                user: admin,
                password: password,
                connectString: cfg.connectString,
            });
        }

        return { hrAdminDataSource, conn };
    }

    async withConnection<T>(
        credentials: any,
        fn: (ctx: {
            hrAdminDataSource: DataSource;
            conn: oracledb.Connection | null;
            passcode: string;
        }) => Promise<T>,
        entities: any[] = [Masterkey],
    ): Promise<T> {
        if (!credentials) {
            throw new UnauthorizedException('Missing PIN credentials for sensitive data access.');
        }

        let hrAdminDataSource: DataSource | undefined;
        let conn: oracledb.Connection | null | undefined;

        try {
            const connection = await this.createConnection(credentials, entities);
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;

            return await fn(connection);
        } catch (error: any) {
            if (error instanceof HttpException) {
                throw error;
            }
            if (
                error?.errorNum === 1017 ||
                (typeof error?.message === 'string' && error.message.includes('ORA-01017'))
            ) {
                throw new UnauthorizedException('Invalid credentials for sensitive data access.');
            }
            throw error;
        } finally {
            await this.closeConnection(hrAdminDataSource as DataSource, conn ?? undefined);
        }
    }

    async executeRefCursor<T = any>(
        conn: oracledb.Connection,
        plsql: string,
        binds: Record<string, any>,
    ): Promise<T[]> {
        const result = await conn.execute(
            plsql,
            {
                ...binds,
                result: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
            },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        const resultSet = (result.outBinds as any)?.result;
        if (!resultSet) {
            return [];
        }
        try {
            return await resultSet.getRows();
        } finally {
            await resultSet.close();
        }
    }

    async closeConnection(
        hrAdminDataSource: DataSource,
        conn?: oracledb.Connection,
    ): Promise<void> {
        if (conn) {
            await conn.close();
        }
        if (hrAdminDataSource && hrAdminDataSource.isInitialized) {
            await hrAdminDataSource.destroy();
        }
    }

    encrypt(text: string): string {
        const cipher = crypto.createCipheriv(
            this.algorithm,
            Buffer.from(this.key),
            Buffer.from(this.iv),
        );
        let encrypted = cipher.update(text);
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return encrypted.toString('hex');
    }

    decrypt(encryptedText: string): string {
        const encryptedBuffer = Buffer.from(encryptedText, 'hex');
        const decipher = crypto.createDecipheriv(
            this.algorithm,
            Buffer.from(this.key),
            Buffer.from(this.iv),
        );
        let decrypted = decipher.update(encryptedBuffer);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    }
}
