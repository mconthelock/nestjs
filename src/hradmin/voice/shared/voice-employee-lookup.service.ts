import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';

import { normalizeEmpno } from './voice-crypto.util';

export interface VoiceEmployeeInfo {
    empno: string;
    name: string;
    position: string;
    department: string;
    posCode?: string;
    posName?: string;
    divCode?: string;
    divName?: string;
    deptCode?: string;
    deptName?: string;
    secCode?: string;
    secName?: string;
}

@Injectable()
export class VoiceEmployeeLookupService {
    constructor(
        @InjectRepository(AMECUSERALL, 'mitsuConnection')
        private readonly amecUserRepo: Repository<AMECUSERALL>,
    ) {}

    async lookupByEmpnos(empnos: string[]): Promise<Map<string, VoiceEmployeeInfo>> {
        const map = new Map<string, VoiceEmployeeInfo>();
        const unique = Array.from(new Set(empnos.map((e) => normalizeEmpno(e)).filter(Boolean)));
        if (unique.length === 0) return map;

        try {
            const rows = await this.amecUserRepo.find({
                where: { SEMPNO: In(unique) },
            });
            for (const row of rows) {
                const key = normalizeEmpno(row.SEMPNO);
                const posName = (row.SPOSNAME || row.SPOSITION || '').trim();
                map.set(key, {
                    empno: key,
                    name: (row.STNAME || row.SNAME || key).trim(),
                    position: posName,
                    department: (row.SDEPT || row.SSEC || row.SDIV || '').trim(),
                    posCode: (row.SPOSCODE || '').trim() || undefined,
                    posName: posName || undefined,
                    divCode: (row.SDIVCODE || '').trim() || undefined,
                    divName: (row.SDIV || '').trim() || undefined,
                    deptCode: (row.SDEPCODE || '').trim() || undefined,
                    deptName: (row.SDEPT || '').trim() || undefined,
                    secCode: (row.SSECCODE || '').trim() || undefined,
                    secName: (row.SSEC || '').trim() || undefined,
                });
            }
        } catch {
            // Gracefully fall back if AMECUSERALL lookup is unavailable
        }

        return map;
    }
}
