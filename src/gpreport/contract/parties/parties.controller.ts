import {
    Controller,
    Get,
    Post,
    Body,
    Patch,
    Param,
    Delete,
    Req,
    UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PartiesService } from './parties.service';
import { CreatePartyDto } from './dto/create-party.dto';
import { UpdatePartyDto } from './dto/update-party.dto';

@UseGuards(AuthGuard('jwt'))
@Controller('contract/parties')
export class PartiesController {
    constructor(private readonly partiesService: PartiesService) {}

    private getLoginUser(req: any): string | undefined {
        return req?.user?.userid ?? req?.user?.user?.users;
    }

    @Post()
    create(@Body() createPartyDto: CreatePartyDto, @Req() req: any) {
        return this.partiesService.create(createPartyDto, this.getLoginUser(req));
    }

    @Get()
    findAll() {
        return this.partiesService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.partiesService.findOne(+id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updatePartyDto: UpdatePartyDto, @Req() req: any) {
        return this.partiesService.update(+id, updatePartyDto, this.getLoginUser(req));
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.partiesService.remove(+id);
    }
}
