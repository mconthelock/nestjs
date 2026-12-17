import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_TRANSACTION } from 'src/common/Entities/gpreport/table/UNIFORM_TRANSACTION.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { CreateUniformTransactionDto } from './dto/create-transaction.dto';
import { AdjustUniformStockDto } from './dto/adjust-stock.dto';

const REQUEST_TYPE_LABELS: Record<number, string> = {
    1: 'Transfer',
    2: 'Maternity',
    3: 'Changing',
    4: 'Buying',
    6: 'New Employee',
};

@Injectable()
export class UniformTransactionRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAll(catowner?: string) {
        const trsRepo = this.getRepository(UNIFORM_TRANSACTION);
        const transactions = await trsRepo.find({
            where: catowner ? { CATOWNER: catowner } : undefined,
            relations: ['product', 'product.category'],
            order: {
                TRS_ID: 'DESC',
            },
        });

        const formPattern = /([A-Z0-9-]+?)(\d{2})-(\d{4,6})/i;
        const hasFormDetail = transactions.some((tx) =>
            formPattern.test(String(tx.TRS_DETAIL ?? '')),
        );

        if (!hasFormDetail) {
            return transactions;
        }

        const forms = await this.getRepository(GPUNF_FORM)
            .createQueryBuilder('unfform')
            .leftJoinAndSelect('unfform.requestType', 'requestType')
            .leftJoinAndSelect('unfform.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .getMany();

        const formTypeMap = new Map<
            string,
            { requestType: string; requestTypeDetail: string }
        >();
        const shortKeyMap = new Map<
            string,
            { requestType: string; requestTypeDetail: string }
        >();

        for (const f of forms) {
            const reqType = String(f.REQUEST_TYPE ?? '').trim();
            const reqTypeDetail =
                String(f.requestType?.RT_DETAIL ?? '').trim() ||
                REQUEST_TYPE_LABELS[Number(reqType)] ||
                '';
            if (!reqTypeDetail) continue;

            const vaname = String(f.form?.formmst?.VANAME ?? 'GP-UNF')
                .trim()
                .toUpperCase();
            const yearShort = String(f.CYEAR2 ?? '').slice(-2);
            const runNo = String(f.NRUNNO ?? '').padStart(6, '0');
            if (!yearShort || !runNo) continue;

            const info = {
                requestType: reqType,
                requestTypeDetail: reqTypeDetail,
            };
            formTypeMap.set(`${vaname}${yearShort}-${runNo}`, info);
            shortKeyMap.set(`${yearShort}-${runNo}`, info);
        }

        return transactions.map((tx) => {
            const detail = String(tx.TRS_DETAIL ?? '');
            const match = detail.match(formPattern);
            if (!match) {
                return tx;
            }
            const prefix = match[1].toUpperCase();
            const yearShort = match[2];
            const runNo = match[3].padStart(6, '0');
            const fullKey = `${prefix}${yearShort}-${runNo}`;
            const shortKey = `${yearShort}-${runNo}`;
            const matched =
                formTypeMap.get(fullKey) ||
                (prefix.includes('UNF') ? shortKeyMap.get(shortKey) : undefined);

            if (!matched) {
                return tx;
            }

            return {
                ...tx,
                REQUEST_TYPE: matched.requestType,
                REQUEST_TYPE_DETAIL: matched.requestTypeDetail,
            };
        });
    }

    async recordApprovalTransactions(dto: CreateUniformTransactionDto) {
        const uniformRepo = this.getRepository(UNIFORM);
        const trsRepo = this.getRepository(UNIFORM_TRANSACTION);

        const requestType = Number(dto.REQUEST_TYPE);
        const empno = String(dto.EMPNO).trim();
        const formNo = String(dto.FORMNO ?? '').trim();
        const label =
            String(dto.TYPE_DETAIL ?? '').trim() ||
            REQUEST_TYPE_LABELS[requestType] ||
            'Uniform Request';
        const baseDetail = [formNo, label].filter(Boolean).join(' - ');
        const now = new Date();

        const inserted: Partial<UNIFORM_TRANSACTION>[] = [];

        for (const item of dto.DETAILS) {
            const prodId = Number(item.PROD_ID);
            const oldProdId = item.OLD_PROD_ID ? Number(item.OLD_PROD_ID) : 0;
            const qty = Number(item.QTY);

            if (!prodId || qty <= 0) continue;

            // 1: Transfer, 2: Maternity, 3: Changing, 4: Buying, 6: New Employee -> Issue (หักออก: TRS_TYPE = '2')
            const product = await uniformRepo.findOne({
                where: { PROD_ID: prodId },
                relations: ['category'],
            });
            if (!product) {
                throw new BadRequestException(`ไม่พบข้อมูลสินค้า PROD_ID: ${prodId}`);
            }

            const currentRemain = Number(product.PROD_REMAIN ?? 0);
            const currentAloc = Number(product.PROD_ALOC ?? 0);
            const newRemain = currentRemain - qty;
            const updatePayload: Partial<UNIFORM> = {
                PROD_REMAIN: newRemain,
                UPDATE_BY: empno,
                UPDATE_DATE: now,
            };
            if (requestType !== 6) {
                updatePayload.PROD_ALOC = Math.max(0, currentAloc - qty);
            }

            await uniformRepo.update({ PROD_ID: prodId }, updatePayload);

            const issueTx: Partial<UNIFORM_TRANSACTION> = {
                TRS_TYPE: '2',
                TRS_PRODUCT: String(prodId),
                TRS_QTY: String(qty),
                TRS_USER: empno,
                TRS_DETAIL: baseDetail,
                REMAINLOG: String(newRemain),
                CATOWNER: String(product.category?.CATOWNER ?? '1'),
            };
            await trsRepo.insert(issueTx);
            inserted.push(issueTx);

            // 3: Changing -> Return old uniform (บวกเข้า: TRS_TYPE = '1')
            if (requestType === 3 && oldProdId > 0) {
                const oldProduct = await uniformRepo.findOne({
                    where: { PROD_ID: oldProdId },
                });
                if (!oldProduct) {
                    throw new BadRequestException(
                        `ไม่พบข้อมูลสินค้าเดิม PROD_ID: ${oldProdId}`,
                    );
                }

                const oldCurrentRemain = Number(oldProduct.PROD_REMAIN ?? 0);
                const oldNewRemain = oldCurrentRemain + qty;

                await uniformRepo.update(
                    { PROD_ID: oldProdId },
                    {
                        PROD_REMAIN: oldNewRemain,
                        UPDATE_BY: empno,
                        UPDATE_DATE: now,
                    },
                );

                const returnTx: Partial<UNIFORM_TRANSACTION> = {
                    TRS_TYPE: '1',
                    TRS_PRODUCT: String(oldProdId),
                    TRS_QTY: String(qty),
                    TRS_USER: empno,
                    TRS_DETAIL: `${baseDetail} (คืนชุดเดิม)`,
                    REMAINLOG: String(oldNewRemain),
                    CATOWNER: '1',
                };
                await trsRepo.insert(returnTx);
                inserted.push(returnTx);
            }
        }

        return {
            status: true,
            message: 'บันทึกข้อมูลการเบิกจ่ายเรียบร้อยแล้ว',
            data: inserted,
        };
    }

    async adjustStock(dto: AdjustUniformStockDto) {
        const uniformRepo = this.getRepository(UNIFORM);
        const trsRepo = this.getRepository(UNIFORM_TRANSACTION);

        const action = dto.ACTION;
        const empno = String(dto.EMPNO ?? '').trim();
        if (!empno) {
            throw new BadRequestException('กรุณาระบุรหัสผู้ทำรายการ');
        }

        const remark = String(dto.REMARK ?? '').trim();
        const baseLabel = action === 'RECEIVE' ? 'รับสินค้าเข้าระบบ' : 'ปรับยอดสต๊อก';
        const detail = remark ? `${baseLabel} - ${remark}` : baseLabel;
        const now = new Date();

        const inserted: Partial<UNIFORM_TRANSACTION>[] = [];

        for (const item of dto.ITEMS) {
            const prodId = Number(item.PROD_ID);
            const qty = Number(item.QTY);

            if (!Number.isInteger(prodId) || prodId <= 0) {
                throw new BadRequestException(`รหัสสินค้าไม่ถูกต้อง: ${item.PROD_ID}`);
            }

            const product = await uniformRepo.findOne({
                where: { PROD_ID: prodId },
                relations: ['category'],
            });
            if (!product) {
                throw new BadRequestException(`ไม่พบข้อมูลสินค้า PROD_ID: ${prodId}`);
            }

            const currentRemain = Number(product.PROD_REMAIN ?? 0);
            let newRemain: number;
            let trsType: '1' | '2';
            let trsQty: number;

            if (action === 'RECEIVE') {
                if (!Number.isInteger(qty) || qty <= 0) {
                    throw new BadRequestException(
                        `จำนวนที่รับเข้าต้องมากกว่า 0 (PROD_ID: ${prodId})`,
                    );
                }
                newRemain = currentRemain + qty;
                trsType = '1';
                trsQty = qty;
            } else {
                if (!Number.isInteger(qty) || qty < 0) {
                    throw new BadRequestException(
                        `จำนวนคงเหลือใหม่ต้องไม่ติดลบ (PROD_ID: ${prodId})`,
                    );
                }
                const diff = qty - currentRemain;
                if (diff === 0) {
                    continue;
                }
                newRemain = qty;
                trsType = diff > 0 ? '1' : '2';
                trsQty = Math.abs(diff);
            }

            await uniformRepo.update(
                { PROD_ID: prodId },
                {
                    PROD_REMAIN: newRemain,
                    UPDATE_BY: empno,
                    UPDATE_DATE: now,
                },
            );

            const tx: Partial<UNIFORM_TRANSACTION> = {
                TRS_TYPE: trsType,
                TRS_PRODUCT: String(prodId),
                TRS_QTY: String(trsQty),
                TRS_USER: empno,
                TRS_DETAIL: detail,
                REMAINLOG: String(newRemain),
                CATOWNER: String(product.category?.CATOWNER ?? '1'),
            };
            await trsRepo.insert(tx);
            inserted.push(tx);
        }

        if (inserted.length === 0) {
            throw new BadRequestException('ไม่มีรายการที่จำนวนสต๊อกเปลี่ยนแปลง');
        }

        return {
            status: true,
            message:
                action === 'RECEIVE'
                    ? 'บันทึกการรับสินค้าเข้าระบบเรียบร้อยแล้ว'
                    : 'บันทึกการปรับยอดสต๊อกเรียบร้อยแล้ว',
            data: inserted,
        };
    }
}
