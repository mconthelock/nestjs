import { Injectable } from '@nestjs/common';
import { ITH } from 'src/common/Entities/datacenter/table/ITH.entity';
import { IthPurchaseReceiptQuery, IthRepository } from './ith.repository';

@Injectable()
export class IthService {
    constructor(private readonly repo: IthRepository) {}

    findPurchaseReceipts(options: IthPurchaseReceiptQuery = {}): Promise<ITH[]> {
        return this.repo.findPurchaseReceipts(options);
    }
}
