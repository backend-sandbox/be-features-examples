import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ProductOrderModule } from "src/stores/product-order/product-order.module";
import { RaffleBullMq } from "./contracts/raffle-queue.types";
import { RaffleQueueProcessor } from "./processors/raffle-queue.processor";
import { RaffleSchedulerProcessor } from "./processors/raffle-scheduler.processor";
import { RaffleWinnerSelector } from "./services/raffle-draw-winners";
import { RaffleSchedulingService } from "./services/raffle-scheduling.service";
import { RaffleSystemService } from "./services/raffle.system.service";

@Module({
  imports: [
    BullModule.registerQueue(
      {
        name: RaffleBullMq.EventScheduler,
        defaultJobOptions: {
          attempts: 2,
          backoff: 1000,
          removeOnFail: true,
          removeOnComplete: true,
        },
      },
      {
        name: RaffleBullMq.EventGoing,
        defaultJobOptions: {
          attempts: 2,
          backoff: 1000,
          removeOnFail: true,
          removeOnComplete: true,
        },
      }
    ),
    ProductOrderModule,
  ],
  providers: [
    RaffleSchedulerProcessor,
    RaffleQueueProcessor,
    RaffleWinnerSelector,
    RaffleSystemService,
    RaffleSchedulingService,
  ],
  exports: [RaffleSchedulingService],
})
export class RaffleBullMqModule {}
