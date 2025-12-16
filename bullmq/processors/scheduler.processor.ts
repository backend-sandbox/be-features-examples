import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { Injectable, OnModuleInit } from "@nestjs/common";
import { Job, Queue } from "bullmq";
import { DateTime } from "luxon";
import { RaffleBullMq, RaffleQueueJobs } from "../contracts/raffle-queue.types";
import { RaffleSystemService } from "../services/raffle.system.service";

@Processor(RaffleBullMq.EventScheduler)
@Injectable()
export class RaffleSchedulerProcessor
  extends WorkerHost
  implements OnModuleInit
{
  constructor(
    @InjectQueue(RaffleBullMq.EventScheduler)
    private readonly schedulerQueue: Queue,
    @InjectQueue(RaffleBullMq.EventGoing) private readonly raffleQueue: Queue,
    private readonly rss: RaffleSystemService
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.schedulerQueue.upsertJobScheduler(
      RaffleQueueJobs.DailyEnqueue,
      { pattern: "23 0 * * *", tz: "UTC" },
      { name: RaffleQueueJobs.DailyEnqueue }
    );
    await this.enqueueTodaysRaffles();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== RaffleQueueJobs.DailyEnqueue) return;
  }

  private async enqueueTodaysRaffles(): Promise<void> {
    const today = DateTime.utc();
    const startOfDay = today.startOf("day").toJSDate();
    const endOfDay = today.endOf("day").toJSDate();
    const now = Date.now();

    const raffles = await this.rss.findMany({
      endAt: { gte: startOfDay, lt: endOfDay },
      status: "ACTIVE",
    });
    const bulkJobs = raffles.map((r) => {
      const finishTs = r.endAt.getTime();
      const delay = Math.max(0, finishTs - now);

      return {
        name: RaffleQueueJobs.Process,
        data: { raffleId: r.id },
        opts: {
          jobId: `raffle_to_process_${r.id}`,
          delay,
          removeOnComplete: true,
          removeOnFail: true,
        },
      };
    });
    await this.raffleQueue.addBulk(bulkJobs);
  }
}
