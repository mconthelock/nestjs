import { Module } from '@nestjs/common';
//ITAdmin [Application] & Form [Login]
import { ApplicationModule } from './application/application.module';
import { AppsmenuModule } from './appsmenu/appsmenu.module';
import { AppsusersModule } from './appsusers/appsusers.module';
import { AppsgroupsModule } from './appsgroups/appsgroups.module';
import { AppsmenuusersModule } from './appsmenuusers/appsmenuusers.module';
import { AppPermissionsModule } from './app-permissions/app-permissions.module';
import { AccesslogModule } from './accesslog/accesslog.module';

//ITAdmin[Logs]
import { OslogsModule } from './oslogs/oslogs.module';
import { DblogsModule } from './dblogs/dblogs.module';
import { ApplogsModule } from './applogs/applogs.module';
import { TasklogsModule } from './tasklogs/tasklogs.module';
import { SpecialuserModule } from './specialuser/specialuser.module';

//ITAdmin[Datacenter]
import { DatacenterModule } from './datacenter/datacenter.module';
import { ProgramModule } from './program/program.module';
import { SpecialProjectModule } from './special-project/special-project.module';
import { RoutineWorkModule } from './routine-work/routine-work.module';
import { SupportTicketModule } from './support-ticket/support-ticket.module';
// import { RevisionModule } from './revision/revision.module';
// import { SourceModule } from './source/source.module';
import { TasksModule } from './tasks/tasks.module';
import { TourModule } from './tour/tour.module';
@Module({
    imports: [
        ApplicationModule,
        AppsmenuModule,
        AppsusersModule,
        AppsgroupsModule,
        AppsmenuusersModule,
        AppPermissionsModule,
        AccesslogModule,
        OslogsModule,
        DblogsModule,
        ApplogsModule,
        TasklogsModule,
        SpecialuserModule,
        DatacenterModule,
        ProgramModule,
        SpecialProjectModule,
        RoutineWorkModule,
        SupportTicketModule,
        // RevisionModule,
        // SourceModule,
        TasksModule,
        TourModule,
    ],
})
export class DocinvModule {}
