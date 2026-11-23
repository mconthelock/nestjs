import { Module } from '@nestjs/common';
import { IeBgrModule } from './ie-bgr/ie-bgr.module';
import { IeFileModule } from './ie-file/ie-file.module';
import { IeTsModule } from './ie-ts/ie-ts.module';
import { IePtsModule } from './IE-PTS/ie-pts.module';
import { IeMdwModule } from './ie-mdw/ie-mdw.module';

@Module({
    imports: [IeBgrModule, IeFileModule, IeTsModule, IePtsModule, IeMdwModule],
})
export class IEFormModule {}
