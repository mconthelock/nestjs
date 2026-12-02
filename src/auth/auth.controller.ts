// src/auth/auth.controller.ts
import {
    Controller,
    Request,
    Post,
    Get,
    Param,
    UseGuards,
    Body,
    Res,
    Req,
    HttpCode,
    HttpStatus,
    UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { Request as ExpressRequest, Response } from 'express';
import * as CryptoJS from 'crypto-js';

import { LoginDto } from './dto/login.dto';
import { directLoginDto } from './dto/direct.dto';
import { CreateResetPasswordDto } from './dto/create-reset-password.dto';
import { getClientIP } from 'src/common/utils/ip.utils';

interface encryptObj {
    text: string;
    key: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService) {}
    @HttpCode(HttpStatus.OK)
    @UseGuards(AuthGuard('local'))
    @Post('login')
    async login(
        @Request() req,
        @Body() loginDto: LoginDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const res = await this.loginResults(req.user, response);
        return res;
    }

    @Post('directlogin')
    async directlogin(
        @Request() req,
        @Body() direct: directLoginDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const ip = String((req as any).clientIp);
        const loginResult = await this.authService.directLogin(direct.username, direct.appid, ip);
        const res = await this.loginResults(loginResult, response);
        return res;
    }

    async loginResults(result: any, response: Response) {
        const loginResult = await this.authService.login(result);
        if (loginResult && loginResult.access_token) {
            const apps = loginResult.info.apps;
            const appuser = loginResult.info.appuser;
            const appgroup = loginResult.info.appgroup;
            const auth = loginResult.info.auth;

            //Create Cookie for JWT Guards
            response.cookie(process.env.JWT_COOKIE_NAME, loginResult.access_token, {
                //httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
            });

            //Create Cookie for Signin Page
            const payload = loginResult.info.payload;
            const encrypt = CryptoJS.AES.encrypt(
                `${payload.apps}-${payload.users}`,
                payload.location,
            ).toString();
            response.cookie(payload.location, encrypt, {
                //httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                expires: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes from now
            });

            return { apps, appuser, appgroup, auth };
        } else {
            throw new UnauthorizedException('ไม่สามารถสร้าง token ได้');
        }
    }

    @Post('cardlogin')
    async cardlogin(
        @Request() req,
        @Body() direct: directLoginDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const ip = String((req as any).clientIp);
        const loginResult = await this.authService.cardLogin(
            direct.username.substring(0, 8),
            direct.appid,
            ip,
        );
        const res = await this.loginResults(loginResult, response);
        return res;
    }

    @Post('encrypt')
    @ApiExcludeEndpoint()
    encryptText(@Body() encrypt: encryptObj) {
        return CryptoJS.AES.encrypt(encrypt.text, encrypt.key).toString();
    }

    @Post('decrypt')
    @ApiExcludeEndpoint()
    decryptText(@Body() encrypt: encryptObj) {
        const decryptedBytes = CryptoJS.AES.decrypt(encrypt.text, encrypt.key);
        return decryptedBytes.toString(CryptoJS.enc.Utf8);
    }

    @Post('resetpassword')
    async resetPassword(@Body() reset: CreateResetPasswordDto) {
        return this.authService.resetPassword(reset);
    }

    @Get('check-ip')
    async checkIp(@Req() request: ExpressRequest): Promise<{ ip: string }> {
        const ip = getClientIP(request);
        return { ip };
    }

    @Get('check-ip-test')
    async checkIpTest(@Req() request: ExpressRequest): Promise<{ ip: string }> {
        const ip = getClientIP(request);
        //return { ip };
        return { ip: `Address: ${ip}` };
    }
}
