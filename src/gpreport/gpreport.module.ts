import { Module } from '@nestjs/common';
import { FireChecksheetModule } from './fire_checksheet/fire-checksheet.module';
import { FireCheckEquipmentModule } from './fire_check_equipment/fire-check-equipment.module';
import { FireModule } from './fire/fire.module';
import { NewsModule } from './news/news.module';
import { BuslineModule } from './busline/busline.module';
import { BusstopModule } from './busstop/busstop.module';
import { BusrouteModule } from './busroute/busroute.module';
import { BuspassengerModule } from './buspassenger/buspassenger.module';
import { OvertimeModule } from './overtime/overtime.module';
import { DispatchModule } from './dispatch/dispatch.module';
import { StyImageModule } from './sty-image/sty-image.module';
import { StyTypeModule } from './sty-type/sty-type.module';
import { StyItemsModule } from './sty-items/sty-items.module';
import { StyPatrolInspectionModule } from './sty-patrol-inspection/sty-patrol-inspection.module';
import { StinpFormModule } from './stinp-form/stinp-form.module';
import { StinpFormListModule } from './stinp-form-list/stinp-form-list.module';
import { UniformModule } from './uniform/uniform.module';
import { LeaveModule } from './leave/leave.module';
import { AttendanceModule } from './attendance/attendance.module';
import { MedicalModule } from './medical/medical.module';
import { TaxModule } from './tax/tax.module';
import { LoanModule } from './loan/loan.module';
import { EmployeeModule } from './employee/employee.module';
import { ExpatModule } from './expat/expat.module';
import { DiligentModule } from './diligent/diligent.module';
import { ReportPermissionModule } from './report-permission/report-permission.module';
import { BeneficiaryModule } from './beneficiary/beneficiary.module';
import { StyFilesModule } from './sty-files/sty-files.module';
import { StyFormFilesModule } from './sty-form-files/sty-form-files.module';

@Module({
    imports: [
        FireChecksheetModule,
        FireCheckEquipmentModule,
        FireModule,
        NewsModule,
        BuslineModule,
        BusstopModule,
        BusrouteModule,
        BuspassengerModule,
        OvertimeModule,
        DispatchModule,
        StyImageModule,
        StyTypeModule,
        StyItemsModule,
        StyPatrolInspectionModule,
        StinpFormModule,
        StinpFormListModule,
        ExpatModule,
        UniformModule,
        LeaveModule,
        AttendanceModule,
        MedicalModule,
        TaxModule,
        LoanModule,
        EmployeeModule,
        ExpatModule,
        DiligentModule,
        ReportPermissionModule,
        BeneficiaryModule,
        StyFilesModule,
        StyFormFilesModule
    ],
})
export class gpreportModule {}
