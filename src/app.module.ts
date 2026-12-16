import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';

//Middleware & Interceptor
import { HttpLoggingInterceptor } from './common/logger/http-logging.interceptor';
import { IpLoggerMiddleware } from './middleware/ip-logger.middleware';
import { RequestIdMiddleware } from './middleware/request-id.middleware';
import { RequestContextMiddleware } from './middleware/request-context.middleware';
import { TransactionInterceptor } from './common/interceptors/transaction.interceptor';

//Modules List
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { AmecMfgModule } from './amecmfg/amecmfg.module';
import { AmecModule } from './amec/amec.module';
import { DocinvModule } from './docinv/docinv.module';
import { gpreportModule } from './gpreport/gpreport.module';
import { WebformModule } from './webform/webform.module';
import { SpModule } from './spprogram/sp.module';
import { MktModule } from './marketing/mkt.module';
import { JobOrderModule } from './joborder/joborder.module';
import { ESCSModule } from './escs/escs.module';
import { HradminModule } from './hradmin/hradmin.module';
import { IdsModule } from './ids/ids.module';
import { ElmesModule } from './elmes/elmes.module';
// import { ItgcModule } from './itgc/itgc.module';
import { AS400Module } from './as400/as400.module';
import { PackingModule } from './packing/packing.module';
import { HbdModule } from './hbd/hbd.module';
import { EarlyHeadMiddleware } from './middleware/early-head.middleware';
import { SafetyModule } from './safety/safety.module';
import { EbudgetModule } from './ebudget/ebudget.module';
import { WarehouseModule } from './warehouse/warehouse.module';

import { PursysModule } from './pursys/pursys.module';
import { WorkloadModule } from './workload/workload.module';
import { DatacenterModule } from './datacenter/datacenter.module';
import { GeneralPartListModule } from './general-part-list/general-part-list.module';
import { MfgReportModule } from './mfgreport/mfgreport.module';
import { CountriesModule } from './countries/countries.module';
import { InnovatModule } from './innovat/innovat.module';
import { IedocModule } from './iedoc/iedoc.module';
import { TakeoutModule } from './takeout/takeout.module';
import { DtiModule } from './dti/dti.module';
import { OcrModule } from './ocr/ocr.module';
import { MfgmonitorModule } from './mfgmonitor/mfgmonitor.module';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        CommonModule,

        //BB8 💣
        AuthModule,
        AmecModule,
        AmecMfgModule,
        DocinvModule,
        gpreportModule,
        WebformModule,
        SpModule,
        MktModule,
        ElmesModule,
        AS400Module,
        HradminModule,
        //JB 🤴
        JobOrderModule,
        ESCSModule,
        PackingModule,
        IdsModule,
        MfgReportModule,
        SafetyModule,
        HbdModule,
        EbudgetModule,
        WarehouseModule,
        PursysModule,
        WorkloadModule,
        DatacenterModule,
        GeneralPartListModule,
        IedocModule,
        InnovatModule,
        CountriesModule,
        TakeoutModule,
        DtiModule,
        TakeoutModule,
        OcrModule,
        MfgmonitorModule,
    ],
    providers: [
        HttpLoggingInterceptor,
        {
            provide: APP_INTERCEPTOR,
            useClass: TransactionInterceptor,
        },
    ],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer
            .apply(
                EarlyHeadMiddleware,
                RequestIdMiddleware,
                RequestContextMiddleware,
                IpLoggerMiddleware,
            )
            .forRoutes('*');
    }
}
