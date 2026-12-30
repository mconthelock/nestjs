import { Module } from '@nestjs/common';
import { IsDevModule } from './is-dev/is-dev.module';
import { IsForm2Module } from './is-form2/is-form2.module';
import { IsForm3Module } from './is-form3/is-form3.module';
import { IsMoModule } from './is-mo/is-mo.module';
import { IsForm4Module } from './is-form4/is-form4.module';
import { IsTidModule } from './is-tid/is-tid.module';
import { IsWorkloadModule } from './is-workload/is-workload.module';
import { IsAdpModule } from './is-adp/is-adp.module';
import { IsFileModule } from './is-file/is-file.module';
import { IsCfsModule } from './is-cfs/is-cfs.module';
import { IsSefModule } from './is-sef/is-sef.module';
import { IsOffModule } from './is-off/is-off.module';
import { IsJdrModule } from './is-jdr/is-jdr.module';
import { IsCboModule } from './is-cbo/is-cbo.module';
import { IsSpecModule } from './is-spec/is-spec.module';
import { IsUatModule } from './is-uat/is-uat.module';
import { IsPurModule } from './is-pur/is-pur.module';

@Module({
    imports: [
        IsDevModule,
        IsForm2Module,
        IsForm3Module,
        IsMoModule,
        IsForm4Module,
        IsTidModule,
        IsWorkloadModule,
        IsAdpModule,
        IsFileModule,
        IsCfsModule,
        IsSefModule,
        IsOffModule,
        IsJdrModule,
        IsCboModule,
        IsSpecModule,
        IsUatModule,
        IsPurModule,
    ],
})
export class ISFormModule {}
