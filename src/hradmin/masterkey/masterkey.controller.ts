import {
    Body,
    Controller,
    Get,
    Post,
    UseGuards,
    Request,
    UnauthorizedException,
    Res,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import { MasterkeyService } from './masterkey.service';

@Controller('hradmin/masterkey')
export class MasterkeyController {
    constructor(private readonly keys: MasterkeyService) {}

    @Post('verified')
    @UseGuards(AuthGuard('jwt'))
    async verified(
        @Request() req,
        @Body() body: { pin: string },
        @Res({ passthrough: true }) response: Response,
    ) {
        const { users, group, apps } = req.user.user;
        // if (!(group === 2 && apps === 20))
        //   throw new UnauthorizedException('You nave no authorization');

        const isValid = await this.keys.verify(users, body.pin);
        if (!isValid) throw new UnauthorizedException('You nave no authorization [user]');

        // console.log(users, group, apps);
        // if (!(group === 1 && apps === 20))
        //     throw new UnauthorizedException(
        //         'You nave no authorization (App or Group)',
        //     );

        if (isValid.status === 'expired') {
            return { status: 'expired' };
        }
        //Create Cookie for Key Guards
        response.cookie(process.env.KEY_COOKIE_NAME, isValid.token, {
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
        });

        return { status: true, role: isValid.role };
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
        if (!isValid) throw new UnauthorizedException('You nave no authorization');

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

    @Post('reset-pin')
    async resetPin(@Body() body: { token: string; newpin: string }) {
        return await this.keys.confirmResetPin(body.token, body.newpin);
    }
}
