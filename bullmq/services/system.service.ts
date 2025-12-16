import { PrismaService } from '@app/common';
import { Prisma } from '@app/common/prisma/.generated/client';
import { OrderIncome } from '@app/common/prisma/.generated/enums';
import { Injectable, Logger } from '@nestjs/common';
import { RAFFLE_INFO } from 'src/raffle/helpers/constants/raffle-additional-info.const';
import { OrderAction } from 'src/stores/product-order/dto/contacts/enums/order-actions.enum';
import { ProductOrderService } from 'src/stores/product-order/services/products-order.system.service';

@Injectable()
export class RaffleSystemService {
  protected readonly logger = new Logger(RaffleSystemService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orderService: ProductOrderService,
  ) {}

  public async findMany<
    ModelT extends Prisma.Args<PrismaService['$']['storeRaffle'], 'findMany'>,
    WhereArgs extends ModelT['where'],
  >(where?: WhereArgs) {
    return this.prisma.$.storeRaffle.findMany({ where: where ?? Prisma.skip });
  }

  public async findRaffleWithCount<
    ModelT extends Prisma.Args<PrismaService['$']['storeRaffle'], 'findUnique'>,
    WhereArgs extends ModelT['where'],
  >(where: WhereArgs) {
    return this.prisma.$.storeRaffle.findFirst({ where, include: { _count: { select: { raffleTicket: true } } } });
  }

  public async update<
    ModelT extends Prisma.Args<PrismaService['$']['storeRaffle'], 'update'>,
    DataArgs extends ModelT['data'],
    SelectArgs extends ModelT['select'],
  >(where: ModelT['where'], data: DataArgs, options: { select: SelectArgs }) {
    return await this.prisma.$.storeRaffle.update({ where, data, select: options.select });
  }

  public async completeRaffle(raffleId: number, winTickets: number[]) {
    const tickets = await this.prisma.$.raffleTicket.updateManyAndReturn({
      where: { raffleId, ticketNumber: { in: winTickets } },
      data: { isWinner: true },
    });

    const finishedRaffle = await this.update(
      { id: raffleId },
      { status: 'FINISHED' },
      { select: { prizeId: true, slug: true } },
    );

    if (winTickets.length === 0) {
      return await this.orderService.handleAction(OrderAction.RESERVE_BACK, {
        orderId: finishedRaffle.prizeId,
      });
    }

    const rewardOrder = await this.orderService.handleAction(OrderAction.REWARD, {
      quantity: tickets.length,
      orderId: finishedRaffle.prizeId,
      userIds: tickets.map(({ userId }) => userId),
      income: OrderIncome.RAFFLE,
      additional: RAFFLE_INFO.ORDER_REWARD(finishedRaffle.slug),
    });

    await this.orderService.handleAction(OrderAction.RESERVE_BACK, { orderId: finishedRaffle.prizeId });

    return rewardOrder;
  }
}
