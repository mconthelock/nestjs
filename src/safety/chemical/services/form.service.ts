import { Injectable, NotFoundException } from '@nestjs/common';
import { deleteFile } from 'src/common/utils/files.utils';
import { StyFilesService } from 'src/gpreport/sty-files/sty-files.service';
import { STY_FILES } from 'src/common/Entities/gpreport/table/STY_FILES.entity';
import { CreateFormDto } from '../dto/form.dto';
import { StyFormFilesRepository } from 'src/gpreport/sty-form-files/sty-form-files.repository';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { FormRepository } from '../repository/form.repository';
import { RevRepository } from '../repository/rev.repository';
import { DeleteFlowStepService } from 'src/webform/flow/delete-flow-step.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { OrganizationsService } from 'src/webform/organizations/organizations.service';

@Injectable()
export class FormService {
    constructor(
        protected readonly fileService: StyFilesService,
        protected readonly linkRepo: StyFormFilesRepository,
        protected readonly createFormService: FormCreateService,
        protected readonly formmstService: FormmstService,
        protected readonly repo: FormRepository,
        protected readonly revRepo: RevRepository,
        protected readonly deleteFlowService: DeleteFlowStepService,
        protected readonly flowService: FlowService,
        protected readonly organizeService: OrganizationsService,
    ) {}

    protected fieldname: Partial<Record<string, string>> = {
        SDS_FILE_ORIGIN: 'CHM_F_ORI',
        SDS_FILE_TRANS: 'CHM_F_TRANS',
        CHEMICAL_IMAGE: 'CHM_IMAGE',
        LAYOUT_FILE: 'CHM_F_LAYOUT',
    };

    async detail(form: FormDto) {
        try {
            const detail = await this.repo.findOneByForm(form);
            if (!detail) {
                throw new NotFoundException('Form not found');
            }
            return {
                status: true,
                message: 'Form retrieved successfully',
                data: detail,
            };
        } catch (error) {
            throw error;
        }
    }

    async request(dto: CreateFormDto, files: Express.Multer.File[], ip: string) {
        // Implement the request logic here
        let movedTargets: string[] = [];
        try {
            const form = await this.createForm(dto.USER_CREATE, ip);

            let owner: string;
            const ownerMaster = await this.revRepo.findOneByCode(dto.OWNERCODE);
            if (!ownerMaster) {
                const organizes = await this.organizeService.findAll();
                const ownerOrg = organizes.data.find(
                    (org) =>
                        org.SDIVCODE === dto.OWNERCODE ||
                        org.SDEPCODE === dto.OWNERCODE ||
                        org.SSECCODE === dto.OWNERCODE,
                );
                if (!ownerOrg) {
                    throw new Error('Owner not found');
                }
                owner =
                    ownerOrg.SSECCODE != '00'
                        ? ownerOrg.SSEC
                        : ownerOrg.SDEPCODE != '00'
                          ? ownerOrg.SDEPT
                          : ownerOrg.SDIVCODE != '00'
                            ? ownerOrg.SDIV
                            : '';
            } else {
                owner = ownerMaster.OWNER;
            }

            // บันทึกข้อมูลลงตาราง STY_CHEMICAL_FORM
            const createFormRecord = await this.repo.create({
                ...form,
                ...dto,
                OWNER: owner,
                FORM_TYPE: 1,
            });

            // ตรวจสอบว่าเป็นสารเคมีใหม่หรือไม่ หากไม่ใช่ (NEW_CHEMICAL === 0) ให้ลบ ผู้ไม่เกี่ยวข้องออกจาก flow
            if (dto.NEW_CHEMICAL === 0) {
                await this.deleteFlowStep(form, ['04', '05', '06']);
            }

            // บันทึกไฟล์
            if (files && files.length > 0) {
                movedTargets = await this.handleFiles({
                    files,
                    dto,
                    form,
                });
            }

            return {
                status: true,
                message: 'Form created successfully',
                data: createFormRecord,
            };
        } catch (error) {
            await Promise.allSettled([
                ...movedTargets.map((p) => deleteFile(p)), // - ลบไฟล์ที่ "ปลายทาง" ทั้งหมดที่ย้ายสำเร็จไปแล้ว (กัน orphan file)
                ...files.map((f) => deleteFile(f.path)), // - ลบไฟล์ใน tmp ที่ยังไม่ได้ย้าย (กันค้าง)
            ]);
            throw error;
        }
    }

    /**
     * @author Sutthipong Tangmongkhoncharoen(24008)
     * @since 2026-12-01
     * @description สร้างฟอร์มใหม่ในระบบสำหรับสารเคมี
     */
    protected async createForm(empno: string, ip: string): Promise<FormDto> {
        // ดึงข้อมูล form master ของแบบฟอร์ม ST-CHM
        const formmst = await this.formmstService.getFormMasterByVaname('ST-CHM');

        // สร้างฟอร์มใหม่ในระบบด้วยข้อมูลจาก form master และผู้ใช้งาน
        const createForm = await this.createFormService.create(
            {
                NFRMNO: formmst.NNO,
                VORGNO: formmst.VORGNO,
                CYEAR: formmst.CYEAR,
                REQBY: empno,
                INPUTBY: empno,
            },
            ip,
        );
        const form = {
            NFRMNO: formmst.NNO,
            VORGNO: formmst.VORGNO,
            CYEAR: formmst.CYEAR,
            CYEAR2: createForm.data.CYEAR2,
            NRUNNO: createForm.data.NRUNNO,
        };
        return form;
    }

    /**
     * @author Sutthipong Tangmongkhoncharoen(24008)
     * @since 2026-12-01
     * @description ลบ Flow step ของฟอร์มที่ตรงกับ extData
     */
    protected async deleteFlowStep(form: FormDto, extData: string[]) {
        const flowTree = await this.flowService.getFlowTree(form);
        const stepNo: string[] = flowTree
            .filter((step: FLOW) => extData.some((code) => step.CEXTDATA === code))
            .map((step: FLOW) => step.CSTEPNO);
        for (const code of stepNo) {
            await this.deleteFlowService.deleteFlowStep({
                ...form,
                CSTEPNO: code,
            });
        }
    }

    /**
     * @author Sutthipong Tangmongkhoncharoen(24008)
     * @since 2026-12-01
     * @description จัดการไฟล์ที่อัปโหลดสำหรับฟอร์มสารเคมี
     */
    protected async handleFiles({
        files,
        dto,
        form,
    }: {
        files: Express.Multer.File[];
        dto: any;
        form: FormDto;
    }): Promise<string[]> {
        const fileData: { fullPath: string[]; data: STY_FILES[] }[] = [];
        const movedTargets: string[] = [];
        for (const file of files) {
            movedTargets.push(file.path);
            if (!this.fieldname[file.fieldname]) {
                throw new Error(`Invalid file fieldname: ${file.fieldname}`);
            }
            const insertFile = await this.fileService.insertFiles(
                {
                    ...dto,
                    FILE_CODE: this.fieldname[file.fieldname],
                    FILE_USERCREATE: dto.USER_CREATE,
                },
                file,
            );
            movedTargets.push(...insertFile.moved.fullPath);
            fileData.push(insertFile.moved);
        }
        // insert ลงตารางเชื่อมข้อมูล STY_FORM_FILES
        for (const file of fileData) {
            for (const data of file.data) {
                await this.linkRepo.create({
                    ...form,
                    FILE_ID: data.FILE_ID,
                });
            }
        }
        return movedTargets;
    }
}
