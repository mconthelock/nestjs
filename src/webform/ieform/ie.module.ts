import { Module } from '@nestjs/common';
import { IeBgrModule } from './ie-bgr/ie-bgr.module';
import { IeBgpModule } from './ie-bgp/ie-bgp.module';
import { IeFileModule } from './ie-file/ie-file.module';
import { IeTsModule } from './ie-ts/ie-ts.module';
import { IePtsModule } from './IE-PTS/ie-pts.module';

@Module({
    imports: [IeBgrModule, IeBgpModule, IeFileModule, IeTsModule, IePtsModule],
})
export class IEFormModule {}
