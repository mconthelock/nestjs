import { Module } from '@nestjs/common';
import { IsDevGatesService } from './is-dev-gates.service';
import { IsDevFormRepository } from './is-dev.repositoty';

@Module({
    providers: [IsDevFormRepository, IsDevGatesService],
    exports: [IsDevFormRepository, IsDevGatesService],
})
export class IsDevGatesModule {}
