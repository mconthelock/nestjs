import {
    Body,
    Controller,
    Delete,
    Param,
    ParseIntPipe,
    Post,
    Put,
    Req,
} from '@nestjs/common';
import { Request } from 'express';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import {
    CreateVendorUserRequestDto,
    DeleteVendorUserRequestDto,
    SearchVendorUserRequestsDto,
    SearchVendorUsersDto,
    UpdateVendorUserRequestDto,
    VendorUserFormKeyDto,
} from './dto/vendor-users.dto';
import { VendorUsersService } from './vendor-users.service';

@Controller('pursys/vendors/users')
export class VendorUsersController {
    constructor(private readonly service: VendorUsersService) {}

    @Post('search')
    searchUsers(@Body() dto: SearchVendorUsersDto) {
        return this.service.searchUsers(dto);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createRequest(
        @Body() dto: CreateVendorUserRequestDto,
        @Req() req: Request,
    ) {
        return this.service.submitCreateRequest(dto, getClientIP(req));
    }

    @Put(':id')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateRequest(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateVendorUserRequestDto,
        @Req() req: Request,
    ) {
        return this.service.submitUpdateRequest(id, dto, getClientIP(req));
    }

    @Delete(':id')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteRequest(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: DeleteVendorUserRequestDto,
        @Req() req: Request,
    ) {
        return this.service.submitDeleteRequest(id, dto, getClientIP(req));
    }

    @Post(':id/reset-password')
    resetPassword(@Param('id', ParseIntPipe) id: number) {
        return this.service.resetPassword(id);
    }

    @Post('requests/search')
    searchRequests(@Body() dto: SearchVendorUserRequestsDto) {
        return this.service.searchRequests(dto);
    }

    @Post('requests/by-form')
    getRequestByForm(@Body() dto: VendorUserFormKeyDto) {
        return this.service.getRequestByFormKey(dto);
    }

    @Post('requests/:id/retry-sync')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    retrySync(@Param('id', ParseIntPipe) id: number) {
        return this.service.retrySync(id);
    }
}
