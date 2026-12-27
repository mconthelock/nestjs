import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SUPPORT_TICKET } from 'src/common/Entities/docinv/table/SUPPORT_TICKET.entity';
import { SUPPORT_ISSUE_KB } from 'src/common/Entities/docinv/table/SUPPORT_ISSUE_KB.entity';
import { SupportTicketController } from './support-ticket.controller';
import { SupportTicketRepository } from './support-ticket.repository';
import { SupportTicketService } from './support-ticket.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [SUPPORT_TICKET, SUPPORT_ISSUE_KB],
            'mitsuConnection',
        ),
    ],
    controllers: [SupportTicketController],
    providers: [SupportTicketRepository, SupportTicketService],
    exports: [SupportTicketService, SupportTicketRepository],
})
export class SupportTicketModule {}
