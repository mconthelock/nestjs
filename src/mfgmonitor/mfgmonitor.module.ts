import { Module } from '@nestjs/common';
import { EfacModule } from './efac/efac.module';

@Module({
    imports: [EfacModule],
})
export class MfgmonitorModule {}
