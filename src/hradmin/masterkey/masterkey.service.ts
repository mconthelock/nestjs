import {
    BadRequestException,
    ForbiddenException,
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
import { Masterkey } from '../../common/Entities/hradmin/table/MASTERKEY.entity';
import { UsersService } from 'src/amec/users/users.service';
import { AppsusersService } from 'src/docinv/appsusers/appsusers.service';
import { MailService } from 'src/common/services/mail/mail.service';
import {
    getAllowedScopesForGroupCode,
    MasterkeyScope,
    normalizeGroupCode,
    resolveScopeFromLocation,
    resolveScopeFromTarget,
} from 'src/auth/key-scope';

@Injectable()
export class MasterkeyService {
    private assetsDir: string;
    constructor(
        private jwtService: JwtService,
        private dbService: DatabaseService,
        @InjectRepository(PasswordTokens, 'mitsuConnection')
        private readonly passwordTokenRepo: Repository<PasswordTokens>,
        private readonly usersService: UsersService,
        private readonly appsusersService: AppsusersService,
        private readonly mailService: MailService,
    ) {}

    private addDays(days: number): Date {
        return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }

    async resolveUserAccess(
        jwtUser: {
            users: string;
            apps?: number;
            groupCode?: string;
            location?: string;
        },
        requestedGroup?: string,
    ): Promise<{ groupCode: string; scopes: MasterkeyScope[] }> {
        let groupCode = normalizeGroupCode(jwtUser?.groupCode);

        if (!groupCode && jwtUser?.users && jwtUser?.apps) {
            const validUser = await this.appsusersService.verifyLogin(jwtUser.users, jwtUser.apps);
            groupCode = normalizeGroupCode(validUser?.group?.GROUP_CODE);
        }

        const allowedScopes = getAllowedScopesForGroupCode(groupCode);
        if (allowedScopes.length === 0) {
            throw new ForbiddenException('You have no authorization to access TWI or Voice.');
        }

        const targetScope =
            resolveScopeFromTarget(requestedGroup) || resolveScopeFromLocation(jwtUser?.location);
        if (targetScope) {
            if (!allowedScopes.includes(targetScope)) {
                throw new ForbiddenException(
                    `You have no authorization to access ${targetScope}.`,
                );
            }
            return { groupCode, scopes: [targetScope] };
        }

        return { groupCode, scopes: allowedScopes };
    }

    signScopeToken(
        encryptedUser: string,
        user: string,
        app: MasterkeyScope,
        groupCode: string,
    ): string {
        return this.jwtService.sign({
            user: encryptedUser,
            sub: user,
            app,
            groupCode: normalizeGroupCode(groupCode),
        });
    }

    async verify(user: string, pin: string) {
        const keys = await this.dbService.getMasterKey();
        const decryptedPin = await keys.find((k) => k.KEY_OWNER === user);
        if (!decryptedPin) return { status: false, token: null };
        const users = this.dbService.decrypt(decryptedPin.KEY_CODE);
        const [pinuser, pinpasskey, pincode, pdfkey] = users.split(':');
        if (pinpasskey == pin) {
            const encryptedUser = this.dbService.encrypt(
                `${pinuser}:${pinpasskey}:${pincode}:${pdfkey}`,
            );
            const payload = {
                user: encryptedUser,
                sub: user,
            };
            const token = this.jwtService.sign(payload);
            if (decryptedPin.KEY_EXPIRE < new Date()) return { status: 'expired', token };

            const allkey = await this.findAll();
            const role = allkey.find((k) => k.KEY_OWNER === user)?.KEY_ROLE;
            return { status: true, token, encryptedUser, role: role };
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
            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            return await masterKeyRepo.update(
                { KEY_OWNER: credentials.sub },
                {
                    KEY_CODE: newCredentials,
                    KEY_EXPIRE: this.addDays(180),
                },
            );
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

            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            return await masterKeyRepo.insert({
                KEY_OWNER: empno,
                KEY_CODE: newCredentials,
                KEY_ROLE: type,
                KEY_EXPIRE: this.addDays(-1),
            });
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
            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            return await masterKeyRepo.update(
                { KEY_OWNER: empno },
                { KEY_ROLE: newRole },
            );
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

            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            return await masterKeyRepo.delete({ KEY_OWNER: empno });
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
        const baseResetUrl = (
            meta?.resetUrl || `${process.env.APP_HOST}/gpsystem/pin/reset`
        ).replace(/\/$/, '');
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
                recipientUser: targetEmpno,
                recipientName,
                recipientThaiName,
                resetLink,
                expiresAt: resetTokenExpiresAt.toLocaleString(),
                requestAt: new Date().toLocaleString(),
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

    private async validateResetToken(token: string) {
        const cleanToken = token?.trim();
        if (!cleanToken) {
            throw new BadRequestException('token is required.');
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

        return tokenRecord;
    }

    async verifyResetToken(token: string) {
        const tokenRecord = await this.validateResetToken(token);
        return {
            status: true,
            valid: true,
            empno: tokenRecord.USER_ID,
            email: tokenRecord.EMAIL,
            expiresAt: tokenRecord.EXPIRES_AT,
        };
    }

    async confirmResetPin(token: string, newpin: string) {
        const cleanNewPin = newpin?.trim();
        const tokenRecord = await this.validateResetToken(token);
        if (!cleanNewPin) {
            throw new BadRequestException('newpin is required.');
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

            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            await masterKeyRepo.update(
                { KEY_OWNER: tokenRecord.USER_ID },
                {
                    KEY_CODE: newCredentials,
                    KEY_EXPIRE: this.addDays(180),
                },
            );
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

    async updateSystemDbPassword(
        authUser: { userid: string; groupCode?: string },
        body: { password: string; admin?: string },
    ) {
        const groupCode = normalizeGroupCode(authUser?.groupCode);
        if (groupCode !== 'ADM') {
            throw new ForbiddenException('Admin permission is required.');
        }

        const emp = await this.usersService.findEmp(authUser?.userid);
        const poscode = Number(emp?.SPOSCODE);
        if (!emp?.SPOSCODE || Number.isNaN(poscode) || poscode > 33) {
            throw new ForbiddenException('Position code must be <= 33.');
        }

        const nextPassword = body?.password?.trim();
        if (!nextPassword) {
            throw new BadRequestException('password is required.');
        }

        const code = await this.dbService.getMasterKey();
        const systemKey = code.find((k) => k.KEY_OWNER === 'SYSTEM');
        if (!systemKey) {
            throw new NotFoundException('Master key for SYSTEM not found.');
        }

        const decrypted = this.dbService.decrypt(systemKey.KEY_CODE);
        const [pinuser, pinpasskey, pincode, pdfkey, currentAdmin] = decrypted.split(':');
        const nextAdmin = body?.admin?.trim() || currentAdmin;
        if (!nextAdmin) {
            throw new BadRequestException('admin username is required.');
        }

        const newCredentials = this.dbService.encrypt(
            `${pinuser}:${pinpasskey}:${pincode}:${pdfkey}:${nextAdmin}:${nextPassword}`,
        );

        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnectionWithCredentials(
                nextAdmin,
                nextPassword,
            );
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;
        } catch (error) {
            console.error('Failed to verify new Oracle credentials:', error);
            throw new BadRequestException('Cannot connect to database with the provided credentials.');
        }

        try {
            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            await masterKeyRepo.update(
                { KEY_OWNER: 'SYSTEM' },
                { KEY_CODE: newCredentials },
            );
            return {
                status: true,
                message: 'SYSTEM database credentials updated successfully.',
            };
        } catch (error) {
            console.error('Error updating SYSTEM master key:', error);
            throw new InternalServerErrorException('Failed to update SYSTEM master key.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }
    }

    async createSystemMasterKey(
        jwtUser: { users: string; apps?: number; groupCode?: string; location?: string },
        body: {
            admin: string;
            password: string;
            pincode: string;
            pdfkey: string;
            pin?: string;
            role?: string;
        },
    ) {
        const access = await this.resolveUserAccess(jwtUser);
        if (access.groupCode !== 'ADM') {
            throw new ForbiddenException('Admin permission is required.');
        }

        const emp = await this.usersService.findEmp(jwtUser?.users);
        const poscode = Number(emp?.SPOSCODE);
        if (!emp?.SPOSCODE || Number.isNaN(poscode) || poscode > 33) {
            throw new ForbiddenException('Position code must be <= 33.');
        }

        const admin = body?.admin?.trim();
        const password = body?.password?.trim();
        const pincode = body?.pincode?.trim();
        const pdfkey = body?.pdfkey?.trim();
        if (!admin || !password || !pincode || !pdfkey) {
            throw new BadRequestException('admin, password, pincode, and pdfkey are required.');
        }

        const existing = await this.dbService.getMasterKey();
        if (existing.some((k) => k.KEY_OWNER === 'SYSTEM')) {
            throw new BadRequestException(
                'Master key for SYSTEM already exists. Use system-password to update.',
            );
        }

        const pin = body?.pin?.trim() || '000000';
        const role = body?.role?.trim() || 'SYSTEM';

        const newCredentials = this.dbService.encrypt(
            `SYSTEM:${pin}:${pincode}:${pdfkey}:${admin}:${password}`,
        );

        let hrAdminDataSource: DataSource;
        let conn: oracledb.Connection;
        try {
            const connection = await this.dbService.createConnectionWithCredentials(
                admin,
                password,
            );
            hrAdminDataSource = connection.hrAdminDataSource;
            conn = connection.conn;
        } catch (error) {
            console.error('Failed to verify Oracle credentials:', error);
            throw new BadRequestException(
                'Cannot connect to database with the provided credentials.',
            );
        }

        try {
            const masterKeyRepo = hrAdminDataSource.getRepository(Masterkey);
            await masterKeyRepo.insert({
                KEY_OWNER: 'SYSTEM',
                KEY_CODE: newCredentials,
                KEY_ROLE: role,
                KEY_EXPIRE: this.addDays(3650),
            });
            return {
                status: true,
                message: 'SYSTEM master key created successfully.',
            };
        } catch (error) {
            console.error('Error creating SYSTEM master key:', error);
            throw new InternalServerErrorException('Failed to create SYSTEM master key.');
        } finally {
            await this.dbService.closeConnection(hrAdminDataSource, conn);
        }
    }
}
