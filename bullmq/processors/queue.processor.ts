import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { RaffleBullMq } from '../contracts/raffle-queue.types';
import { RaffleWinnerSelector } from '../services/raffle-draw-winners';
import { RaffleSystemService } from '../services/raffle.system.service';

@Processor(RaffleBullMq.EventGoing)
export class RaffleQueueProcessor extends WorkerHost {
  constructor(
    private readonly rss: RaffleSystemService,
    private readonly rws: RaffleWinnerSelector,
  ) {
    super();
  }

  async process(job: Job<{ raffleId: string }>): Promise<void> {
    const { raffleId } = job.data;

    const raffle = await this.rss.findRaffleWithCount({ id: +raffleId });
    if (!raffle || raffle.status !== 'ACTIVE') {
      return;
    }
    await this.rss.update({ id: raffle.id }, { status: 'DRAW' }, { select: { id: true } });

    const winners = this.rws.drawWinners(raffle._count.raffleTicket, raffle.winnersQuantity);

    await this.rss.completeRaffle(raffle.id, winners);

    //TODO Notify WINNER
    // this.notificationService.notifyWinners(winners, raffle);
  }
}
