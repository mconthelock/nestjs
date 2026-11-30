import {
    BadRequestException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { CreatefeotDetails } from './dto/create-fe-ot.dto';
import { FEOTRepository } from './fe-ot.repository';
import { UpdatefeotDto, UpdateFEOTRequests } from './dto/update-fe-ot.dto';
import { existsSync } from 'node:fs';
import { Response } from 'express';
import { joinPaths, moveFileFromMulter } from 'src/common/utils/files.utils';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { HandleFileFormService } from 'src/webform/handle-file-form/handle-file-form.service';
import { AmeccalendarService } from 'src/amecmfg/ameccalendar/ameccalendar.service';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { FeFileService } from '../fe-file/fe-file.service';

@Injectable()
export class FEOTService {
    constructor(
        private readonly repo: FEOTRepository,
        private readonly formmstService: FormmstService,
        private readonly formCreateService: FormCreateService,
        private readonly doactionService: DoactionFlowService,
        private readonly handleFileFormService: HandleFileFormService,
        private readonly amecCalendarService: AmeccalendarService,
        private readonly feFileService: FeFileService,
    ) {}

    private readonly path = `\\\\amecnas\\AMECWEB\\File\\${process.env.STATE == 'production' ? 'production' : 'development'}\\Form\\FE\\FE-OT`;

    async create(dto: CreatefeotDetails, file: Express.Multer.File) {
        try {
            const details = { ...dto };
            delete details.WORKFILE;
            if (file) {
                details.WORKFILE = file.originalname;
            }
            const result = await this.repo.createDetails(details);
            if (file) {
                await moveFileFromMulter({
                    file,
                    destination: await joinPaths(this.path, 'tmp'),
                    newName: file.originalname,
                });
            }
            return {
                status: true,
                message: 'Create FE OT details successfully',
                data: result,
            };
        } catch (error) {
            throw new InternalServerErrorException({
                status: false,
                message: 'Create FE OT failed',
                error: error.message,
            });
        }
    }

    async isLastFiveWorkingDays(date: Date = new Date()) {
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Bangkok',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(date);

        const year = Number(parts.find((part) => part.type === 'year')?.value);
        const month = Number(
            parts.find((part) => part.type === 'month')?.value,
        );
        const day = Number(parts.find((part) => part.type === 'day')?.value);

        const monthPrefix = year * 10000 + month * 100;
        const workId = monthPrefix + day;
        const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

        const calendar = await this.amecCalendarService.listCalendar(
            monthPrefix + 1,
            monthPrefix + lastDay,
        );

        // return calendar
        //     .filter((entry) => entry.DAYOFF === 0)
        //     .slice(-5)
        //     .some((entry) => entry.WORKID === workId);
        // const canCreateForm = calendar
        //     .filter((entry) => entry.DAYOFF === 0)
        //     .slice(-5)
        //     .some((entry) => entry.WORKID === workId);
        const workingDays = calendar.filter((entry) => entry.DAYOFF === 0);
        const firstOfLastFive = workingDays[workingDays.length - 5];
        const canCreateForm = firstOfLastFive?.WORKID === workId;

        const nextMonth = new Date(Date.UTC(year, month, 1));

        return {
            canCreateForm,
            PLANYEAR: nextMonth.getUTCFullYear(),
            PLANMONTH: nextMonth.getUTCMonth() + 1,
        };
    }

    async createForm(ip: string) {
        try {
            // ดึงข้อมูล Form Master
            const formmst =
                await this.formmstService.getFormMasterByVaname('FE-OT');
            if (!formmst) {
                throw new Error(
                    'Form master not found for FE-OT. Check FORMMST table.',
                );
            }
            const form: any = {
                NFRMNO: formmst.NNO,
                VORGNO: formmst.VORGNO,
                CYEAR: formmst.CYEAR,
            };
            // const isLastFiveWorkingDays = await this.isLastFiveWorkingDays();
            const { canCreateForm, PLANYEAR, PLANMONTH } =
                await this.isLastFiveWorkingDays();

            if (!canCreateForm) {
                throw new BadRequestException(
                    'สร้างฟอร์ม FE-OT ได้เฉพาะวันแรกของช่วง 5 วันทำงานสุดท้ายของเดือน',
                );
            }
            // สร้าง Form
            const createForm = await this.formCreateService.create(
                {
                    ...form,
                    REQBY: '13246',
                    INPUTBY: '13246',
                    DRAFT: '1',
                },
                ip,
            );
            form.CYEAR2 = createForm.data.CYEAR2;
            form.NRUNNO = createForm.data.NRUNNO;

            const insertOTrequest = await this.repo.createOTrequest({
                ...form,
                PLANYEAR,
                PLANMONTH,
            });
            // const formno = await this.formService.getFormno(form);
            // const data = [];
            // const files = await this.repo.getDataOTall();
            // for (const file of files) {
            //     if (!file.WORKFILE?.trim()) continue;
            //     moveFileFormPath({
            //         originalPath: await joinPaths(
            //             this.path,
            //             'tmp',
            //             file.WORKFILE ?? null,
            //         ),
            //         destination: await joinPaths(this.path, formno),
            //     });
            // }
            // ตรวจสอบผลการสร้าง Form
            if (!createForm?.status) {
                const errMsg =
                    createForm?.message?.message ||
                    createForm?.message ||
                    'Unknown error';
                throw new Error(`Form creation failed: ${errMsg}`);
            }
            return {
                status: true,
                message: 'FE-OT form created successfully',
                data: {
                    form: createForm,
                    otRequest: insertOTrequest,
                },
            };
        } catch (error) {
            throw error;
        }
    }

    async getDataOT(dto: {
        PLANYEAR: number;
        PLANMONTH: number;
        SEMPNO: string;
    }) {
        return this.repo.getDataOT(dto);
    }

    async getDataOTall(dto: { PLANYEAR: number; PLANMONTH: number }) {
        return this.repo.getDataOTall(dto);
    }

    async getshowdataOT() {
        return this.repo.getshowdataOT();
    }

    async remove(dto: {
        PLANYEAR: number;
        PLANMONTH: number;
        SEMPNO: string;
        WORKDATE: string;
    }) {
        const result = await this.repo.remove(dto);

        if (!result.affected) {
            return {
                status: false,
                message: 'OT data not found',
            };
        }
        return {
            status: true,
            message: 'Delete FE OT detail successfully',
            data: result,
        };
    }

    async update(dto: UpdatefeotDto, file: Express.Multer.File) {
        try {
            const changes = { ...dto };
            delete changes.WORKFILE;

            if (file) {
                changes.WORKFILE = file.originalname;
            }

            const result = await this.repo.update(changes);

            if (!result.affected) {
                return {
                    status: false,
                    message: 'OT data not found',
                };
            }
            if (file) {
                await moveFileFromMulter({
                    file,
                    destination: await joinPaths(this.path, 'tmp'),
                    newName: file.originalname,
                });
            }

            return {
                status: true,
                message: 'Update FE OT detail successfully',
                data: result,
            };
        } catch (error) {
            throw new InternalServerErrorException({
                status: false,
                message: 'Update FE OT detail failed',
                error: error.message,
            });
        }
    }

    async download(
        dto: {
            PLANYEAR: number;
            PLANMONTH: number;
            SEMPNO: string;
            WORKDATE: string;
        },
        res: Response,
    ) {
        const record = await this.repo.findOneByKeys(dto);
        const fileName = record?.WORKFILE;

        if (!fileName) {
            throw new NotFoundException('FILE_NOT_FOUND');
        }

        if (/[\\/:]/.test(fileName) || fileName === '.' || fileName === '..') {
            throw new NotFoundException('FILE_NOT_FOUND');
        }

        const fullPath = await joinPaths(this.path, 'tmp', fileName);

        if (!existsSync(fullPath)) {
            throw new NotFoundException('FILE_NOT_FOUND');
        }

        return res.download(fullPath, fileName);
    }

    async findOne(dto: FormDto) {
        return this.repo.findOne(dto);
    }

    async doaction(dto: UpdateFEOTRequests, ip: string) {
        try {
            const form = {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            };

            const updateResult = await this.repo.updateRequest(
                form,
                dto.PLANREMARK,
            );
            if (!updateResult.affected) {
                throw new BadRequestException('FE-OT request not found');
            }
            const doAction = await this.doactionService.doAction(
                {
                    ...form,
                    EMPNO: dto.EMPNO,
                    ACTION: dto.ACTION,
                    REMARK: dto.REMARK,
                },
                ip,
            );
            if (!doAction.status) {
                throw new Error(doAction.message);
            }
            return {
                status: true,
                message: 'PLANREMARK updated successfully',
            };
        } catch (error) {
            throw new Error(`Failed to action: ${error.message}`);
        }
    }

    async uploadfileOT(dto: FormDto, file: Express.Multer.File) {
        const form = {
            NFRMNO: dto.NFRMNO,
            VORGNO: dto.VORGNO,
            CYEAR: dto.CYEAR,
            CYEAR2: dto.CYEAR2,
            NRUNNO: dto.NRUNNO,
        };
        if (file) {
            const save = await this.handleFileFormService.insertFiles(
                {
                    ...form,
                    FORM_TYPE: 'FE',
                    CREATEBY: '13246',
                },
                file,
            );
        }
    }

    async deleteAttachmentRecord(fileId: number) {
        return this.feFileService.deleteFileByID(fileId);
    }
}
