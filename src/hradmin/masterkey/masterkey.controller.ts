import {
    Body,
    Controller,
    Get,
    Post,
    Query,
    UseGuards,
    Request,
    UnauthorizedException,
    Res,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import { ALL_MASTERKEY_SCOPES, getKeyCookieName } from 'src/auth/key-scope';
import { MasterkeyService } from './masterkey.service';

@Controller('hradmin/masterkey')
export class MasterkeyController {
    constructor(private readonly keys: MasterkeyService) {}

    @Post('verified')
    @UseGuards(AuthGuard('jwt'))
    async verified(
        @Request() req,
        @Body() body: { pin: string; group?: string },
        @Res({ passthrough: true }) response: Response,
    ) {
        const { users } = req.user.user;
        const access = await this.keys.resolveUserAccess(req.user.user, body?.group);

        const isValid = await this.keys.verify(users, body.pin);
        if (!isValid || isValid.status === false) {
            throw new UnauthorizedException('You nave no authorization [user]');
        }

        if (isValid.status === 'expired') {
            return { status: 'expired' };
        }

        // Create app-scoped cookies for Key Guards and clear unauthorized scopes
        for (const scope of ALL_MASTERKEY_SCOPES) {
            const cookieName = getKeyCookieName(scope);
            if (access.scopes.includes(scope)) {
                const scopedToken = this.keys.signScopeToken(
                    isValid.encryptedUser,
                    users,
                    scope,
                    access.groupCode,
                );
                response.cookie(cookieName, scopedToken, {
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'strict',
                });
            } else {
                response.clearCookie(cookieName);
            }
        }

        return {
            status: true,
            role: isValid.role,
            groupCode: access.groupCode,
            scopes: access.scopes,
        };
    }

    @Get('all')
    @UseGuards(AuthGuard('jwt'))
    async findAll(@Request() req) {
        const { users, group, apps } = req.user.user;
        // console.log(users, group, apps);
        // if (!(group === 2 && apps === 20))
        //     throw new UnauthorizedException('You nave no authorization');

        const data = await this.keys.findAll();
        return data.map((item) => {
            const { KEY_CODE, ...rest } = item;
            return rest;
        });
    }

    @Post('update')
    @UseGuards(AuthGuard('jwt'))
    async update(@Request() req, @Body() body: { pin: string; newpin: string }) {
        const { users, group, apps } = req.user.user;
        // if (!(group === 2 && apps === 20))
        //     throw new UnauthorizedException('You nave no authorization');

        const isValid = await this.keys.verify(users, body.pin);
        if (!isValid || !isValid.status || !isValid.token) {
            throw new UnauthorizedException('You nave no authorization');
        }

        return await this.keys.updateMasterKey(isValid.token, users, body.newpin);
    }

    @Post('create')
    @UseGuards(AuthGuard('key'))
    async create(@Request() req, @Body() body: { empno: string; type: string }) {
        return await this.keys.createMasterKey(req.user.user, body.empno, body.type);
    }

    @Post('role')
    @UseGuards(AuthGuard('key'))
    async updateRole(@Request() req, @Body() body: { newRole: string; empno: string }) {
        return await this.keys.updateRole(req.user.user, body.newRole, body.empno);
    }

    @Post('delete')
    @UseGuards(AuthGuard('key'))
    async delete(@Request() req, @Body() body: { empno: string }) {
        return await this.keys.deleteMasterKey(req.user.user, body.empno);
    }

    @Post('system')
    @UseGuards(AuthGuard('jwt'))
    async createSystem(
        @Request() req,
        @Body()
        body: {
            admin: string;
            password: string;
            pincode: string;
            pdfkey: string;
            pin?: string;
            role?: string;
        },
    ) {
        return await this.keys.createSystemMasterKey(req.user.user, body);
    }

    @Post('system-password')
    @UseGuards(AuthGuard('key'))
    async updateSystemPassword(
        @Request() req,
        @Body() body: { password: string; admin?: string },
    ) {
        return await this.keys.updateSystemDbPassword(req.user, body);
    }

    @Post('forgot')
    @UseGuards(AuthGuard('jwt'))
    async forgot(@Request() req, @Body() body: { empno?: string; resetUrl?: string }) {
        const empno = body?.empno || req.user?.user?.users || req.user?.userid;
        return await this.keys.requestResetPin(empno, {
            ipAddress: req.clientIp || req.ip,
            userAgent: req.headers?.['user-agent'],
            resetUrl: body?.resetUrl,
        });
    }

    @Get('verify-reset-token')
    async verifyResetToken(@Query('token') token: string) {
        return await this.keys.verifyResetToken(token);
    }

    @Post('reset-pin')
    async resetPin(@Body() body: { token: string; newpin?: string; newPin?: string; pin?: string }) {
        return await this.keys.confirmResetPin(
            body?.token,
            body?.newpin ?? body?.newPin ?? body?.pin,
        );
    }

    @Post('reset-by-token')
    async resetByToken(
        @Body() body: { token: string; newpin?: string; newPin?: string; pin?: string },
    ) {
        return await this.keys.confirmResetPin(
            body?.token,
            body?.newpin ?? body?.newPin ?? body?.pin,
        );
    }
}
