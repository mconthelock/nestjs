import {
    BadRequestException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DatabaseService } from '../shared/database.service';
import { DataSource, Repository } from 'typeorm';
import * as oracledb from 'oracledb';
import * as crypto from 'crypto';
import { PasswordTokens } from 'src/common/Entities/webform/table/PASSWORD_RESET_TOKENS.entity';
import { UsersService } from 'src/amec/users/users.service';
import { MailService } from 'src/common/services/mail/mail.service';

@Injectable()
export class MasterkeyService {
    private assetsDir: string;
    constructor(
        private jwtService: JwtService,
        private dbService: DatabaseService,
        @InjectRepository(PasswordTokens, 'mitsuConnection')
        private readonly passwordTokenRepo: Repository<PasswordTokens>,
        private readonly usersService: UsersService,
        private readonly mailService: MailService,
    ) {}

    async verify(user: string, pin: string) {
        const keys = await this.dbService.getMasterKey();
        const decryptedPin = await keys.find((k) => k.KEY_OWNER === user);
        if (!decryptedPin) return { status: false, token: null };
        const users = this.dbService.decrypt(decryptedPin.KEY_CODE);
        const [pinuser, pinpasskey, pincode, pdfkey] = users.split(':');
        if (pinpasskey == pin) {
            const payload = {
                user: this.dbService.encrypt(`${pinuser}:${pinpasskey}:${pincode}:${pdfkey}`),
                sub: user,
            };
            const token = this.jwtService.sign(payload);
            if (decryptedPin.KEY_EXPIRE < new Date()) return { status: 'expired', token };

            const allkey = await this.findAll();
            const role = allkey.find((k) => k.KEY_OWNER === user)?.KEY_ROLE;
            return { status: true, token, role: role };
        }
        return { status: false, token: null };
    }

    async findAll() {
        return this.dbService.getMasterKey();
    }

    async updateMasterKey(cer: string, user: string, newpin: string) {
        const credentials = this.jwtService.verify(cer, {
            secret: process.env.JWT_SECRET,
        });

        const code = await this.dbService.getMasterKey();
        const decryptedPin = await code.find((k) => k.KEY_OWNER === user);
        if (!decryptedPin) return false;

        const users = this.dbService.decrypt(decryptedPin.KEY_CODE);
        const [pinuser, pinpasskey, pincode, pdfkey, admin, pwd] = users.split(':');
        const newCredentials = this.dbService.encrypt(
            `${pinuser}:${newpin}:${pincode}:${pdfkey}:${admin}:${pwd}`,
        );

        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnection(credentials.user);
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;
            const result = await conn.execute(
                `UPDATE MASTERKEY
        SET KEY_CODE = :KEY_CODE, KEY_EXPIRE = SYSDATE + 180
        WHERE KEY_OWNER = :KEY_OWNER`,
                {
                    KEY_CODE: newCredentials,
                    KEY_OWNER: credentials.sub,
                },
            );
            await conn.commit();
            return result;
        } catch (error) {
            console.error('Error fetching Master data:', error);
            throw new InternalServerErrorException('Failed to fetch Master data.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }
    }

    async createMasterKey(credentials: any, empno: string, type: string) {
        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnection(credentials);
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;

            const code = await this.dbService.getMasterKey();
            const decryptedPin = await code.find((k) => k.KEY_OWNER === 'SYSTEM');
            if (!decryptedPin) return false;

            const users = this.dbService.decrypt(decryptedPin.KEY_CODE);
            const [pinuser, pinpasskey, pincode, pdfkey, admin, pwd] = users.split(':');
            const newCredentials = this.dbService.encrypt(
                `${empno}:000000:${pincode}:${pdfkey}:${admin}:${pwd}`,
            );

            const result = await conn.execute(
                `INSERT INTO MASTERKEY VALUES (:KEY_OWNER, :KEY_CODE, :KEY_ROLE, SYSDATE -1)`,
                {
                    KEY_OWNER: empno,
                    KEY_CODE: newCredentials,
                    KEY_ROLE: type,
                },
            );
            await conn.commit();
            return result;
        } catch (error) {
            console.error('Error fetching Master data:', error);
            throw new InternalServerErrorException('Failed to fetch Master data.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }
    }

    async updateRole(credentials: any, newRole: string, empno: string) {
        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnection(credentials);
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;
            const result = await conn.execute(
                `UPDATE MASTERKEY SET KEY_ROLE = :KEY_ROLE WHERE KEY_OWNER = :KEY_OWNER`,
                {
                    KEY_ROLE: newRole,
                    KEY_OWNER: empno,
                },
            );
            await conn.commit();
            return result;
        } catch (error) {
            console.error('Error fetching Master data:', error);
            throw new InternalServerErrorException('Failed to fetch Master data.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }
    }

    async deleteMasterKey(credentials: any, empno: string) {
        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnection(credentials);
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;

            const result = await conn.execute(
                `DELETE FROM MASTERKEY WHERE KEY_OWNER = :KEY_OWNER`,
                {
                    KEY_OWNER: empno,
                },
            );
            await conn.commit();
            return result;
        } catch (error) {
            console.error('Error fetching Master data:', error);
            throw new InternalServerErrorException('Failed to fetch Master data.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }
    }

    async requestResetPin(
        empno: string,
        meta?: { ipAddress?: string; userAgent?: string; resetUrl?: string },
    ) {
        const targetEmpno = empno?.trim();
        if (!targetEmpno) {
            throw new BadRequestException('empno is required.');
        }

        const code = await this.dbService.getMasterKey();
        const targetKey = code.find((k) => k.KEY_OWNER === targetEmpno);
        if (!targetKey) {
            throw new NotFoundException(`Master key for ${targetEmpno} not found.`);
        }

        const user = await this.usersService.findEmp(targetEmpno);
        const recipientEmail = user?.SRECMAIL?.trim() || process.env.MAIL_ADMIN;
        if (!recipientEmail) {
            throw new BadRequestException(`Email for ${targetEmpno} not found.`);
        }

        const resetToken = crypto.randomBytes(32).toString('hex');
        const resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
        const now = new Date();

        await this.passwordTokenRepo
            .createQueryBuilder()
            .update(PasswordTokens)
            .set({
                USED_AT: now,
                STATUS: 'expired',
                EXPIRES_AT: now,
            })
            .where('USER_ID = :userId', { userId: targetEmpno })
            .andWhere('USED_AT IS NULL')
            .andWhere('(EXPIRES_AT IS NULL OR EXPIRES_AT > :now)', { now })
            .execute();

        await this.passwordTokenRepo.save({
            USER_ID: targetEmpno,
            EMAIL: recipientEmail,
            TOKEN_HASH: resetToken,
            EXPIRES_AT: resetTokenExpiresAt,
            STATUS: 'pending',
            IP_ADDRESS: meta?.ipAddress || null,
            USER_AGENT: meta?.userAgent || null,
        });

        const defaultBaseUrl = (
            process.env.APP_HRADMIN ||
            process.env.APP_FORM ||
            process.env.APP_HOST ||
            'http://localhost:3001'
        ).replace(/\/$/, '');
        const baseResetUrl = (meta?.resetUrl || `${defaultBaseUrl}/hradmin/reset-pin`).replace(
            /\/$/,
            '',
        );
        const separator = baseResetUrl.includes('?') ? '&' : '?';
        const resetLink = `${baseResetUrl}${separator}token=${resetToken}`;

        const recipientName = user?.SNAME || user?.STNAME || targetEmpno;
        const recipientThaiName = user?.STNAME || user?.SNAME || targetEmpno;
        this.assetsDir = process.env.ASSETS_DIR || 'src/common/services/mail/templates/assets';
        await this.mailService.sendMail({
            template: 'gpreport/pin-code/forgot',
            from: `HR System Admin <${process.env.MAIL_FROM}>`,
            to: recipientEmail,
            subject: 'PIN Code Reset Request',
            context: {
                recipientName,
                recipientThaiName,
                resetLink,
                expiresAt: resetTokenExpiresAt.toLocaleString(),
                companyName: 'AMEC HR Admin System',
            },
            attachments: [
                {
                    filename: 'webflow-logo.png',
                    path: `${this.assetsDir}/webflow-logo.png`,
                    cid: 'brand-logo',
                },
            ],
        });

        return {
            status: true,
            message: 'PIN reset email sent',
            email: recipientEmail,
            expiresAt: resetTokenExpiresAt,
        };
    }

    async confirmResetPin(token: string, newpin: string) {
        const cleanToken = token?.trim();
        const cleanNewPin = newpin?.trim();
        if (!cleanToken) {
            throw new BadRequestException('token is required.');
        }
        if (!cleanNewPin) {
            throw new BadRequestException('newpin is required.');
        }

        const tokenRecord = await this.passwordTokenRepo.findOne({
            where: { TOKEN_HASH: cleanToken },
        });
        if (!tokenRecord) {
            throw new BadRequestException('Invalid reset token.');
        }
        if (tokenRecord.USED_AT || tokenRecord.STATUS !== 'pending') {
            throw new BadRequestException('Reset token has already been used or expired.');
        }

        const now = new Date();
        if (tokenRecord.EXPIRES_AT && new Date(tokenRecord.EXPIRES_AT) < now) {
            await this.passwordTokenRepo.update(
                { ID: tokenRecord.ID },
                {
                    USED_AT: now,
                    STATUS: 'expired',
                },
            );
            throw new BadRequestException('Reset token has expired.');
        }

        const code = await this.dbService.getMasterKey();
        const targetKey = code.find((k) => k.KEY_OWNER === tokenRecord.USER_ID);
        if (!targetKey) {
            throw new NotFoundException(`Master key for ${tokenRecord.USER_ID} not found.`);
        }

        const users = this.dbService.decrypt(targetKey.KEY_CODE);
        const [pinuser, , pincode, pdfkey, admin, pwd] = users.split(':');
        const newCredentials = this.dbService.encrypt(
            `${pinuser}:${cleanNewPin}:${pincode}:${pdfkey}:${admin}:${pwd}`,
        );

        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnection(targetKey.KEY_CODE);
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;

            await conn.execute(
                `UPDATE MASTERKEY
                SET KEY_CODE = :KEY_CODE, KEY_EXPIRE = SYSDATE + 180
                WHERE KEY_OWNER = :KEY_OWNER`,
                {
                    KEY_CODE: newCredentials,
                    KEY_OWNER: tokenRecord.USER_ID,
                },
            );
            await conn.commit();
        } catch (error) {
            console.error('Error resetting Master key:', error);
            throw new InternalServerErrorException('Failed to reset Master key.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }

        await this.passwordTokenRepo.update(
            { ID: tokenRecord.ID },
            {
                USED_AT: new Date(),
                STATUS: 'used',
            },
        );

        return {
            status: true,
            message: 'PIN code has been reset successfully.',
        };
    }
}
