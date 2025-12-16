import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

import { Deposit, DepositPaymentType, DepositStatus } from "@prisma/client";

import { convertBalanceAmount } from "../../shared/utils";
import { FireblocksTxEventPayload } from "./types";
import { parseUserIdFromFireBlockVault } from "./utils";
import { EvoLogger } from "@bebkovan/server-core";
import {
  AffiliateCommissionPayload,
  T_DepositAffiliateAndBonus,
} from "../../affiliate/affiliate.types";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { FireblocksDepositAlreadyCompletedException } from "./exception";
import { FeeCalculationResult } from "src/crypto-config/crypto-config.utils";
import { DepositWithUser } from "../shared/payment.types";

@Injectable()
export class FireblocksRepositry {
  constructor(private readonly prisma: PrismaService) {}

  async updatePendingPayment(
    payload: FireblocksTxEventPayload
  ): Promise<Deposit | null> {
    const { id, amount, amountUSD, destinationAddress, assetId, txHash } =
      payload;
    const userId = parseUserIdFromFireBlockVault(payload);

    if (!userId) return null;

    try {
      return await this.prisma.deposit.upsert({
        where: {
          paymentId: id,
        },
        create: {
          status: DepositStatus.PENDING,
          paymentType: DepositPaymentType.CRYPTO,
          amount: amount,
          currency: assetId,
          paymentId: id,
          txHash: txHash,
          payAddress: destinationAddress,
          userId: userId,
          usdAmount: convertBalanceAmount(amountUSD),
        },
        update: {},
      });
    } catch (e) {
      EvoLogger.error(
        FireblocksRepositry,
        `Deposit with paymentId: ${id} has already been completed or confirmed`,
        {
          payload,
          error: e,
        }
      );
    }
  }

  async findDepositByPaymentIdAndComplete(paymentId: string) {
    return this.prisma.deposit.findUnique({
      where: {
        paymentId,
        status: DepositStatus.COMPLETE,
      },
    });
  }

  async updateFinishedPayment(
    payload: FireblocksTxEventPayload,
    userId: number,
    depositPayload?: T_DepositAffiliateAndBonus,
    feeInfo?: FeeCalculationResult
  ): Promise<DepositWithUser> {
    const { id, amount, amountUSD, destinationAddress, assetId, txHash } =
      payload;

    try {
      return await this.prisma.deposit.upsert({
        where: {
          paymentId: id,
          status: { not: DepositStatus.COMPLETE },
        },
        create: {
          status: DepositStatus.COMPLETE,
          paymentType: DepositPaymentType.CRYPTO,
          amount: amount,
          currency: assetId,
          paymentId: id,
          payAddress: destinationAddress,
          userId: userId,
          txHash: txHash,
          usdAmount: convertBalanceAmount(amountUSD),
          feeAmountUsd: feeInfo?.feeAmountUsd,
          feePercentage: feeInfo?.feePercentageBasisApplied,
          feeFixedUsd: feeInfo?.feeFixedUsdApplied,
          promoCodeId: depositPayload?.depositBonusInfo.promoCodeBonus?.id,
          affiliateId: depositPayload?.affiliateCodeId,
          affiliateAmount: depositPayload?.affiliateAmount,
          depositBonus:
            depositPayload?.depositBonusInfo.totalDepositBonusAmount,
          metadata: {
            activeAffiliateCode:
              depositPayload?.depositBonusInfo.affiliateBonus
                .activeAffiliateCode,
            depositBonusBreakdown: {
              affiliateBonus:
                depositPayload?.depositBonusInfo.depositBonusBreakdown
                  .affiliateBonus,
              promoCodeBonus:
                depositPayload?.depositBonusInfo.depositBonusBreakdown
                  .promoCodeBonus,
            },
          },
        },
        update: {
          status: DepositStatus.COMPLETE,
          amount: amount,
          currency: assetId,
          paymentId: id,
          payAddress: destinationAddress,
          userId: userId,
          txHash: txHash,
          usdAmount: convertBalanceAmount(amountUSD),
          feeAmountUsd: feeInfo?.feeAmountUsd,
          feePercentage: feeInfo?.feePercentageBasisApplied,
          feeFixedUsd: feeInfo?.feeFixedUsdApplied,
          promoCodeId: depositPayload?.depositBonusInfo.promoCodeBonus?.id,
          affiliateId: depositPayload?.affiliateCodeId,
          affiliateAmount: depositPayload?.affiliateAmount,
          depositBonus:
            depositPayload?.depositBonusInfo.totalDepositBonusAmount,
          metadata: {
            activeAffiliateCode:
              depositPayload?.depositBonusInfo.affiliateBonus
                .activeAffiliateCode,
            depositBonusBreakdown: {
              affiliateBonus:
                depositPayload?.depositBonusInfo.depositBonusBreakdown
                  .affiliateBonus,
              promoCodeBonus:
                depositPayload?.depositBonusInfo.depositBonusBreakdown
                  .promoCodeBonus,
            },
          },
        },
        include: {
          user: {
            select: {
              email: true,
              username: true,
              isEmailValidForSending: true,
            },
          },
        },
      });
    } catch (e) {
      if (e instanceof PrismaClientKnownRequestError) {
        if (e.code === "P2002") {
          throw new FireblocksDepositAlreadyCompletedException(payload);
        }
      }
      throw e;
    }
  }
}
