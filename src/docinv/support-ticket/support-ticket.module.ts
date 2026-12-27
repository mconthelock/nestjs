import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SUPPORT_TICKET } from 'src/common/Entities/docinv/table/SUPPORT_TICKET.entity';
import { SupportTicketController } from './support-ticket.controller';
import { SupportTicketRepository } from './support-ticket.repository';
import { SupportTicketService } from './support-ticket.service';

@Module({
    imports: [TypeOrmModule.forFeature([SUPPORT_TICKET], 'mitsuConnection')],
    controllers: [SupportTicketController],
    providers: [SupportTicketRepository, SupportTicketService],
    exports: [SupportTicketService, SupportTicketRepository],
})
export class SupportTicketModule {}
