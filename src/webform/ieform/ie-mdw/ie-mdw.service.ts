import { Injectable } from '@nestjs/common';
import { CreateIeMdwDto } from './dto/create-ie-mdw.dto';
import { UpdateIeMdwDto } from './dto/update-ie-mdw.dto';
import { ApproveIemdwDto } from './dto/approve-ie-mdw.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';

@Injectable()
export class IeMdwService {
    constructor(protected readonly doactionService: DoactionFlowService) {}
    create(createIeMdwDto: CreateIeMdwDto) {
        return 'This action adds a new ieMdw';
    }

    async approve(dto: ApproveIemdwDto, ip: string) {
        try {
            const { ACTION, EMPNO } = dto;
            const form = {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            };
            const resact = await this.doactionService.doAction(
                {
                    ...form,
                    ACTION: ACTION,
                    EMPNO: EMPNO,
                },
                ip,
            );
        } catch (error) {
            throw new Error('Approve IE-MDW Form Error: ' + error.message);
        }
    }

    findAll() {
        return `This action returns all ieMdw`;
    }

    findOne(id: number) {
        return `This action returns a #${id} ieMdw`;
    }

    update(id: number, updateIeMdwDto: UpdateIeMdwDto) {
        return `This action updates a #${id} ieMdw`;
    }

    remove(id: number) {
        return `This action removes a #${id} ieMdw`;
    }
}
