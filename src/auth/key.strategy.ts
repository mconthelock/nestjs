import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../amec/users/users.service';
import {
    getKeyCookieName,
    isGroupCodeAllowedForScope,
    MasterkeyScope,
    normalizeGroupCode,
} from './key-scope';

const scopedCookieExtractor = (scope: MasterkeyScope) => (req: Request): string | null => {
    if (req && req.cookies) {
        return req.cookies[getKeyCookieName(scope)] || null;
    }
    return null;
};

const anyKeyCookieExtractor = (req: Request): string | null => {
    if (!req || !req.cookies) return null;
    return (
        req.cookies[getKeyCookieName('twi')] ||
        req.cookies[getKeyCookieName('voice')] ||
        req.cookies[getKeyCookieName()] ||
        null
    );
};

@Injectable()
export class KeyStrategy extends PassportStrategy(Strategy, 'key') {
    constructor(
        private readonly UsersService: UsersService,
        private readonly jwtService: JwtService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromExtractors([anyKeyCookieExtractor]),
            ignoreExpiration: false,
            secretOrKey: process.env.JWT_SECRET,
            passReqToCallback: true,
        });
    }

    async validate(req: Request, payload: any) {
        const user = await this.UsersService.findEmp(payload.sub);
        if (!user) {
            throw new UnauthorizedException('You have no permission to access data.');
        }

        const appScope: MasterkeyScope | undefined = payload.app;
        const groupCode = normalizeGroupCode(payload.groupCode);

        // Sliding expiration: renew the cookie while the user keeps calling the API
        const refreshedToken = this.jwtService.sign({
            user: payload.user,
            sub: payload.sub,
            ...(appScope ? { app: appScope } : {}),
            ...(groupCode ? { groupCode } : {}),
        });
        (req as any).res?.cookie(getKeyCookieName(appScope), refreshedToken, {
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
        });

        return {
            userid: payload.sub,
            user: payload.user,
            app: appScope,
            groupCode,
        };
    }
}

@Injectable()
export class KeyTwiStrategy extends PassportStrategy(Strategy, 'key-twi') {
    constructor(
        private readonly UsersService: UsersService,
        private readonly jwtService: JwtService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromExtractors([scopedCookieExtractor('twi')]),
            ignoreExpiration: false,
            secretOrKey: process.env.JWT_SECRET,
            passReqToCallback: true,
        });
    }

    async validate(req: Request, payload: any) {
        const user = await this.UsersService.findEmp(payload.sub);
        if (!user) {
            throw new UnauthorizedException('You have no permission to access data.');
        }

        const groupCode = normalizeGroupCode(payload.groupCode);
        if (payload.app !== 'twi' || !isGroupCodeAllowedForScope(groupCode, 'twi')) {
            throw new ForbiddenException('You have no permission to access TWI.');
        }

        const refreshedToken = this.jwtService.sign({
            user: payload.user,
            sub: payload.sub,
            app: 'twi',
            groupCode,
        });
        (req as any).res?.cookie(getKeyCookieName('twi'), refreshedToken, {
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
        });

        return {
            userid: payload.sub,
            user: payload.user,
            app: 'twi',
            groupCode,
        };
    }
}

@Injectable()
export class KeyVoiceStrategy extends PassportStrategy(Strategy, 'key-voice') {
    constructor(
        private readonly UsersService: UsersService,
        private readonly jwtService: JwtService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromExtractors([scopedCookieExtractor('voice')]),
            ignoreExpiration: false,
            secretOrKey: process.env.JWT_SECRET,
            passReqToCallback: true,
        });
    }

    async validate(req: Request, payload: any) {
        const user = await this.UsersService.findEmp(payload.sub);
        if (!user) {
            throw new UnauthorizedException('You have no permission to access data.');
        }

        const groupCode = normalizeGroupCode(payload.groupCode);
        if (payload.app !== 'voice' || !isGroupCodeAllowedForScope(groupCode, 'voice')) {
            throw new ForbiddenException('You have no permission to access Voice.');
        }

        const refreshedToken = this.jwtService.sign({
            user: payload.user,
            sub: payload.sub,
            app: 'voice',
            groupCode,
        });
        (req as any).res?.cookie(getKeyCookieName('voice'), refreshedToken, {
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
        });

        return {
            userid: payload.sub,
            user: payload.user,
            app: 'voice',
            groupCode,
        };
    }
}
