import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MasterkeyService } from './masterkey.service';
import { MasterkeyController } from './masterkey.controller';
import { AuthModule } from 'src/auth/auth.module';
import { UsersModule } from 'src/amec/users/users.module';
import { AppsusersModule } from 'src/docinv/appsusers/appsusers.module';
import { MailModule } from 'src/common/services/mail/mail.module';
import { PasswordTokens } from 'src/common/Entities/webform/table/PASSWORD_RESET_TOKENS.entity';
import { DatabaseService } from '../shared/database.service';
import { Masterkey } from '../../common/Entities/hradmin/table/MASTERKEY.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([Masterkey], 'datacenterConnection'),
        TypeOrmModule.forFeature([PasswordTokens], 'mitsuConnection'),
        AuthModule,
        UsersModule,
        AppsusersModule,
        MailModule,
    ],
    controllers: [MasterkeyController],
    providers: [MasterkeyService, DatabaseService],
    exports: [MasterkeyService, DatabaseService],
})
export class MasterkeyModule {}
