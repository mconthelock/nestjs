import { Injectable } from '@nestjs/common';
import { CreateIeMdwDto } from './dto/create-ie-mdw.dto';
import { UpdateIeMdwDto } from './dto/update-ie-mdw.dto';

@Injectable()
export class IeMdwService {
  create(createIeMdwDto: CreateIeMdwDto) {
    return 'This action adds a new ieMdw';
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
