import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { DateTime } from 'luxon';
import { RaffleBullMq, RaffleQueueJobs } from '../contracts/raffle-queue.types';

@Injectable()
export class RaffleSchedulingService {
  constructor(
    @InjectQueue(RaffleBullMq.EventGoing)
    private readonly raffleQueue: Queue,
  ) {}

  private isTodayUtc(date: Date): boolean {
    const dt = DateTime.fromJSDate(date).toUTC();
    return dt.hasSame(DateTime.utc(), 'day');
  }

  async rescheduleDraw(raffleId: number, endAt: Date): Promise<void> {
    const jobId = `raffle_to_process_${raffleId}`;

    const existing = await this.raffleQueue.getJob(jobId);

    if (existing) {
      await existing.remove();
    }

    if (this.isTodayUtc(endAt)) {
      const now = Date.now();
      const then = endAt.getTime();
      const delay = Math.max(0, then - now);

      await this.raffleQueue.add(
        RaffleQueueJobs.Process,
        { raffleId: raffleId.toString() },
        {
          jobId,
          delay,
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    }
  }

  async scheduleDrawIfEndsToday(raffleId: number, endAt: Date): Promise<void> {
    await this.rescheduleDraw(raffleId, endAt);
  }
}
