import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AmecUserAllModule } from 'src/amec/amecuserall/amecuserall.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormModule } from 'src/webform/form/form.module';
import { FormmstModule } from 'src/webform/formmst/formmst.module';
import { MailModule } from 'src/common/services/mail/mail.module';
import { OrganizationsModule } from 'src/webform/organizations/organizations.module';
import { SequenceOrgModule } from 'src/webform/sequence-org/sequence-org.module';
import { StyFilesModule } from 'src/gpreport/sty-files/sty-files.module';
import { StyFormFilesModule } from 'src/gpreport/sty-form-files/sty-form-files.module';
import { StyTypeModule } from 'src/gpreport/sty-type/sty-type.module';

import { FollowController } from './controllers/follow.controller';
import { FollowService } from './services/follow.service';
import { FormController } from './controllers/form.controller';
import { MasterController } from './controllers/master.controller';
import { RevController } from './controllers/rev.controller';
import { SectionController } from './controllers/section.controller';

import { FileRepository } from './repository/file.repository';
import { FollowRepository } from './repository/follow.repository';
import { FormRepository } from './repository/form.repository';
import { MasterRepository } from './repository/master.repository';
import { RevRepository } from './repository/rev.repository';
import { SectionDetailRepository } from './repository/section-detail.repository';
import { SectionRepository } from './repository/section.repository';

import { ApproveService } from './services/approve.service';
import { CreateService } from './services/create.service';
import { FormService } from './services/form.service';
import { MasterService } from './services/master.service';
import { RevService } from './services/rev.service';
import { RebuildService } from './services/rebuild.service';
import { SectionService } from './services/section.service';
import { ModifyService } from './services/modify.service';

import { STY_CHEMICAL } from 'src/common/Entities/gpreport/table/STY_CHEMICAL.entity';
import { STY_CHEMICAL_FORM } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_FORM.entity';
import { STY_CHEMICAL_REV } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_REV.entity';
import { STY_CHEMICAL_SECTION } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_SECTION.entity';
import { STY_CHM_SEC } from 'src/common/Entities/gpreport/views/STY_CHM_SEC.entity';
import { STY_CHEMICAL_SECDETAIL } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_SECDETAIL.entity';
import { STY_CHEMICAL_CONTROL } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_CONTROL.entity';
import { STY_CHEMICAL_FILES } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_FILES.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                STY_CHEMICAL,
                STY_CHEMICAL_SECTION,
                STY_CHEMICAL_FORM,
                STY_CHEMICAL_REV,
                STY_CHM_SEC,
                STY_CHEMICAL_SECDETAIL,
                STY_CHEMICAL_CONTROL,
                STY_CHEMICAL_FILES,
            ],
            'mitsuConnection',
        ),
        FormModule,
        FormmstModule,
        FlowModule,
        OrganizationsModule,
        SequenceOrgModule,
        MailModule,
        AmecUserAllModule,
        StyFormFilesModule,
        StyFilesModule,
        StyTypeModule,
    ],
    controllers: [
        FollowController,
        MasterController,
        RevController,
        SectionController,
        FormController,
    ],
    providers: [
        // Services
        FollowService,
        MasterService,
        RevService,
        RebuildService,
        CreateService,
        SectionService,
        FormService,
        ModifyService,
        ApproveService,

        // Repository
        FollowRepository,
        FileRepository,
        MasterRepository,
        RevRepository,
        FormRepository,
        SectionRepository,
        SectionDetailRepository,
    ],
})
export class SafetyChemicalModule {}
