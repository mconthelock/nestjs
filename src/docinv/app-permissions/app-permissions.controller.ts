import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { AppPermissionsService } from './app-permissions.service';
import {
    ReplaceGroupPermissionsDto,
    SavePermissionMasterDto,
    UpsertUserPermissionDto,
} from './dto/app-permissions.dto';

@Controller('docinv/app-permissions')
export class AppPermissionsController {
    constructor(private readonly service: AppPermissionsService) {}

    @Get('master/:program')
    listPermissions(@Param('program', ParseIntPipe) program: number) {
        return this.service.listPermissions(program);
    }

    @Post('master')
    @UseTransaction('mitsuConnection')
    savePermission(@Body() dto: SavePermissionMasterDto) {
        return this.service.savePermission(dto);
    }

    @Delete('master/:program/:permKey')
    @UseTransaction('mitsuConnection')
    deletePermission(
        @Param('program', ParseIntPipe) program: number,
        @Param('permKey') permKey: string,
    ) {
        return this.service.deletePermission(program, decodeURIComponent(permKey));
    }

    @Get('groups/:program/:groupId')
    getGroupPermissions(
        @Param('program', ParseIntPipe) program: number,
        @Param('groupId', ParseIntPipe) groupId: number,
    ) {
        return this.service.getGroupPermissions(program, groupId);
    }

    @Put('groups/:program/:groupId')
    @UseTransaction('mitsuConnection')
    replaceGroupPermissions(
        @Param('program', ParseIntPipe) program: number,
        @Param('groupId', ParseIntPipe) groupId: number,
        @Body() dto: ReplaceGroupPermissionsDto,
    ) {
        return this.service.replaceGroupPermissions(program, groupId, dto);
    }

    @Get('users/:program/:userId')
    getUserOverrides(
        @Param('program', ParseIntPipe) program: number,
        @Param('userId') userId: string,
    ) {
        return this.service.getUserOverrides(program, userId);
    }

    @Put('users/:program/:userId')
    @UseTransaction('mitsuConnection')
    upsertUserOverride(
        @Param('program', ParseIntPipe) program: number,
        @Param('userId') userId: string,
        @Body() dto: UpsertUserPermissionDto,
    ) {
        return this.service.upsertUserOverride(program, userId, dto);
    }

    @Delete('users/:program/:userId/:permKey')
    @UseTransaction('mitsuConnection')
    deleteUserOverride(
        @Param('program', ParseIntPipe) program: number,
        @Param('userId') userId: string,
        @Param('permKey') permKey: string,
    ) {
        return this.service.deleteUserOverride(program, userId, decodeURIComponent(permKey));
    }

    @Get('effective/:program/:groupId/:userId')
    resolveEffective(
        @Param('program', ParseIntPipe) program: number,
        @Param('groupId', ParseIntPipe) groupId: number,
        @Param('userId') userId: string,
    ) {
        return this.service.resolveEffectivePermissions(program, groupId, userId);
    }
}
