import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from '../../amec/users/users.service';
import { AnnualUniformRepository } from './annual.repository';
import { UniformTransactionRepository } from './transaction.repository';
import { UniformCategoryRepository } from './category.repository';

import { CreateAnnualDto } from './dto/create-annual.dto';
import { CreateUNAFormDto } from './dto/create-una-form.dto';
import { CreateUniformTransactionDto } from './dto/create-transaction.dto';
import { AdjustUniformStockDto } from './dto/adjust-stock.dto';
import { UpdateUniformDto } from './dto/update-uniform.dto';
import { CreateUniformCategoryDto, UpdateUniformCategoryDto } from './dto/category.dto';

import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_CATEGORY } from 'src/common/Entities/gpreport/table/UNIFORM_CATEGORY.entity';
import { UNIFORM_RIGHT } from 'src/common/Entities/gpreport/table/UNIFORM_RIGHT.entity';
import { UniformCalendar } from 'src/common/Entities/gpreport/table/UNIFORM_CALENDAR.entity';
import { AnnualUniform } from 'src/common/Entities/gpreport/table/UNIFORM_ANNUAL.entity';
import { AnnualUniformDetail } from 'src/common/Entities/gpreport/table/UNIFORM_ANNUAL_DETAIL.entity';
import { CreateCalendarDto } from './dto/create-calendar.dto';
import { UpdateUniformRightDto } from './dto/update-right.dto';

@Injectable()
export class UniformService {
    constructor(
        @InjectRepository(UNIFORM, 'mitsuConnection')
        private readonly uniform: Repository<UNIFORM>,

        @InjectRepository(UNIFORM_CATEGORY, 'mitsuConnection')
        private readonly category: Repository<UNIFORM_CATEGORY>,

        @InjectRepository(UniformCalendar, 'mitsuConnection')
        private readonly calendar: Repository<UniformCalendar>,

        @InjectRepository(UNIFORM_RIGHT, 'mitsuConnection')
        private readonly right: Repository<UNIFORM_RIGHT>,

        protected readonly repo: AnnualUniformRepository,
        protected readonly transactionRepo: UniformTransactionRepository,
        protected readonly categoryRepo: UniformCategoryRepository,
        private UsersService: UsersService,
    ) {}

    findAll() {
        return this.uniform.find({
            relations: ['category'],
        });
    }

    async updateUniform(data: UpdateUniformDto) {
        const existing = await this.uniform.findOne({
            where: { PROD_ID: data.PROD_ID },
        });
        if (!existing) {
            throw new BadRequestException('Uniform not found');
        }
        return await this.uniform.update({ PROD_ID: data.PROD_ID }, data);
    }

    findCategories(catowner?: string) {
        return this.categoryRepo.findAll(catowner);
    }

    async createCategory(data: CreateUniformCategoryDto) {
        return this.categoryRepo.createCategoryWithProducts(data);
    }

    async updateCategory(data: UpdateUniformCategoryDto) {
        return this.categoryRepo.updateCategory(data);
    }

    //Calendar
    async findCalendar() {
        return this.calendar.find();
    }

    async upsertCalendar(data: CreateCalendarDto) {
        const existing = await this.calendar.find({
            where: { FYEAR: data.FYEAR },
        });
        if (existing.length) {
            await this.calendar.update(
                { FYEAR: data.FYEAR },
                {
                    SDATE: data.SDATE,
                    EDATE: data.EDATE,
                    UPDATE_AT: data.UPDATE_AT,
                    UPDATE_BY: data.UPDATE_BY,
                },
            );
        } else {
            await this.calendar.insert({
                FYEAR: data.FYEAR,
                SDATE: data.SDATE,
                EDATE: data.EDATE,
                CREATE_AT: data.UPDATE_AT,
                CREATE_BY: data.UPDATE_BY,
            });
        }
        return this.calendar.find({ where: { FYEAR: data.FYEAR } });
    }

    async deleteCalendar(year: number) {
        const existing = await this.calendar.find({
            where: { FYEAR: year },
        });
        if (!existing.length) {
            throw new BadRequestException('No calendar found to delete');
        }
        return this.calendar.delete({ FYEAR: year });
    }

    //Rights Request
    async findRights() {
        const rights = await this.right.find();
        const users = await this.UsersService.search();
        const userFiltered = users.filter(
            (u) => u.CSTATUS === '1' && parseInt(u.SPOSCODE) < 97 && parseInt(u.SPOSCODE) != 80,
        );
        const data = userFiltered.map((user) => {
            const userRights = rights.filter((right) => right.EMPCOD === user.SEMPNO);
            return {
                ...user,
                rights: userRights,
            };
        });
        return data;
    }

    async updateRights(data: UpdateUniformRightDto) {
        const existing = await this.right.find({
            where: { EMPCOD: data.EMPCOD },
        });
        if (existing.length) {
            await this.right.update({ EMPCOD: data.EMPCOD }, data);
        } else {
            await this.right.insert(data);
        }
        return this.right.find({ where: { EMPCOD: data.EMPCOD } });
    }

    //Annual Request
    async findAnnualRequestYear(year: number) {
        const users = await this.UsersService.search();
        const userFiltered = users.filter((u) => u.CSTATUS === '1' && parseInt(u.SPOSCODE) < 80);
        const request = await this.repo.findYear(year);
        const data = userFiltered.map((user) => {
            const userRreq = request.filter((req) => req.REQ_USER === user.SEMPNO);
            return {
                ...user,
                result: userRreq,
            };
        });
        return data;
    }

    async findAnnualRequest(userId: string, year: number) {
        return this.repo.search(userId, year);
    }

    async createAnnualRequest(data: CreateAnnualDto, ip: string) {
        const { DETAILS, ...header } = data ?? {};

        if (!Array.isArray(DETAILS)) {
            throw new BadRequestException('DETAILS must be an array');
        }

        const detail: Partial<AnnualUniformDetail>[] = DETAILS;
        const result = await this.repo.create(header as Partial<AnnualUniform>, detail);
        return { status: 'success', result };
    }

    async deleteRequest(userId: string, year: number) {
        const existingRequests = await this.repo.search(userId, year);
        if (!existingRequests.length) {
            throw new BadRequestException('No requests found to delete');
        }
        return this.repo.delete(userId, year);
    }

    async deleteRequestDetail(userId: string, year: number) {
        const existingRequests = await this.repo.search(userId, year);
        if (!existingRequests.length) {
            throw new BadRequestException('No requests found to delete');
        }
        return this.repo.deleteDetail(userId, year);
    }

    //Transaction
    async findTransactions(catowner?: string) {
        return this.transactionRepo.findAll(catowner);
    }

    //Transaction (Approve Requisition)
    async createTransaction(data: CreateUniformTransactionDto) {
        return this.transactionRepo.recordApprovalTransactions(data);
    }

    //Stock Receive / Adjust
    async adjustStock(data: AdjustUniformStockDto) {
        return this.transactionRepo.adjustStock(data);
    }
}
