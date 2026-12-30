import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_PERMISSIONS } from 'src/common/Entities/docinv/table/APP_PERMISSIONS.entity';
import { APP_PERMISSIONS_GROUP } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import { APP_PERMISSIONS_USER } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_USER.entity';
import { AppPermissionsController } from './app-permissions.controller';
import { AppPermissionsRepository } from './app-permissions.repository';
import { AppPermissionsService } from './app-permissions.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [APP_PERMISSIONS, APP_PERMISSIONS_GROUP, APP_PERMISSIONS_USER],
            'mitsuConnection',
        ),
    ],
    controllers: [AppPermissionsController],
    providers: [AppPermissionsRepository, AppPermissionsService],
    exports: [AppPermissionsService],
})
export class AppPermissionsModule {}
