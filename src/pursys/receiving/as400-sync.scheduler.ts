import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MailService } from 'src/common/services/mail/mail.service';
import { ReceivingIngestionService } from './receiving-ingestion.service';

const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour between alert emails

@Injectable()
export class As400SyncScheduler {
    private readonly logger = new Logger(As400SyncScheduler.name);
    private isRunning = false;
    private lastAlertSentAt = 0;

    constructor(
        private readonly ingestionService: ReceivingIngestionService,
        @Optional() private readonly mailService?: MailService,
    ) {}

    /**
     * รัน Sync AS400 (AMECMFG.ITH) อัตโนมัติทุก 15 นาที
     * และตรวจสอบ Sync Health หากค้างเกิน 2 ชั่วโมงให้แจ้งเตือนใน Log และส่ง Alert Email
     */
    @Cron('*/15 * * * *')
    async handleScheduledSync() {
        if (process.env.AS400_ITH_SYNC_ENABLED === 'false') {
            return;
        }
        if (this.isRunning) {
            this.logger.warn(
                'AS400 ITH sync is already running; skipping overlapping tick',
            );
            return;
        }

        this.isRunning = true;
        try {
            const result =
                await this.ingestionService.syncFromAs400('CRON_AS400_ITH');
            this.logger.log(
                `AS400 ITH sync completed: fetched=${result.fetchedRows}, inserted=${result.insertedCount}, skipped=${result.skippedCount}, affectedPOs=${result.affectedOrders.length}`,
            );
        } catch (err: any) {
            this.logger.error(
                `AS400 ITH scheduled sync failed: ${err?.message || err}`,
            );
        } finally {
            this.isRunning = false;
            await this.checkSyncHealth();
        }
    }

    async checkSyncHealth() {
        try {
            const health = await this.ingestionService.getSyncHealth();
            if (health.isStale) {
                const msg = `[ALERT] AS400 ITH Sync Health is stale/failed: status=${health.status}, lastSyncedAt=${health.lastSyncedAt}, error=${health.lastError ?? 'none'}`;
                this.logger.warn(msg);

                const alertEmail = process.env.AS400_SYNC_ALERT_EMAIL;
                const now = Date.now();
                if (
                    alertEmail &&
                    this.mailService &&
                    now - this.lastAlertSentAt >= ALERT_COOLDOWN_MS
                ) {
                    await this.mailService
                        .sendMail({
                            to: alertEmail
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            subject:
                                '[ALERT] AS400 ITH Receiving Sync Stale (> 2 Hours)',
                            html: `<p>${msg}</p>`,
                        })
                        .then(() => {
                            this.lastAlertSentAt = now;
                        })
                        .catch((mailErr) => {
                            this.logger.error(
                                `Failed to send AS400 sync stale alert email: ${mailErr?.message || mailErr}`,
                            );
                        });
                }
            }
            return health;
        } catch (err: any) {
            this.logger.error(
                `Failed to check AS400 ITH sync health: ${err?.message || err}`,
            );
            return null;
        }
    }
}
