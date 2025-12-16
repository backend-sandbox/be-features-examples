import * as crypto from "node:crypto";
import { forwardRef, Inject, Injectable } from "@nestjs/common";
import { AccountingService } from "../../accounting/accounting.service";
import {
  AffiliateEarnTypeEnum,
  DepositPaymentType,
  SiteConfigType,
  TransactionReferenceType,
  TransactionTag,
  TransactionType,
  WithdrawalStatus,
} from "@prisma/client";
import { CentsNumber, convertBalanceAmount } from "../../shared/utils";
import { AffiliateService } from "../../affiliate/affiliate.service";
import {
  BaseFireblocksEvent,
  FireblocksTxEventPayload,
  FireblocksTxStatus,
} from "./types";
import { isSweepingTransaction, parseUserIdFromFireBlockVault } from "./utils";
import { ApiException, ApiCode } from "../../shared/exceptions";
import {
  FIREBLOCKS_CURRENCY_SYMBOL_MAP,
  FIREBLOCKS_PUBLIC_KEY,
  FireblocksSupportedCryptoCurrency,
} from "./constants";
import { EvoLogger } from "@bebkovan/server-core";
import { PrismaTransactional } from "@bebkovan/prisma-transactional";
import { UserRepository } from "../../user/repository";
import { SiteConfigService } from "../../site-config/site-config.service";
import { ConfigService } from "../../env-config/env-config.service";
import { EmailSenderService } from "../../mail/email-sender.service";
import {
  NotificationContext,
  T_DepositContext,
} from "../../notification/notification.type";
import { NotificationService } from "../../notification/notification.service";
import { CustomerIoService } from "../../customer-io/customer-io.service";
import getUuidByString from "uuid-by-string";
import { TrafficService } from "../../user/service";
import { CryptoConfigService } from "src/crypto-config/services/crypto-config.service";
import { calculateFee } from "src/crypto-config/crypto-config.utils";
import { WithdrawalRepository } from "../../withdrawal/withdrawal.repository";
import { UserProducer } from "../../user/job/user.producer";
import { FireblocksRepositry } from "./fireblocks.repository";
import { DepositBonusService } from "src/affiliate/deposit-bonus.service";

@Injectable()
export class FireblocksEventHandler {
  constructor(
    private readonly fireblocksRepository: FireblocksRepositry,
    @Inject(forwardRef(() => AffiliateService))
    private readonly affiliateService: AffiliateService,
    private readonly accountingService: AccountingService,
    private readonly withdrawalRepository: WithdrawalRepository,
    private readonly userRepository: UserRepository,
    private readonly emailService: EmailSenderService,
    @Inject(forwardRef(() => SiteConfigService))
    private readonly siteConfigService: SiteConfigService,
    private readonly configService: ConfigService,
    private readonly notificationService: NotificationService,
    private readonly customerIoService: CustomerIoService,
    private readonly trafficService: TrafficService,
    @Inject(forwardRef(() => CryptoConfigService))
    private readonly cryptoConfigService: CryptoConfigService,
    private readonly userProducer: UserProducer,
    private readonly depositBonusService: DepositBonusService
  ) {}

  //TODO The deposit confirmation functionality should be processed in a queue to ensure retries and prevent losses.
  async handlePayloadStatus(
    payload: BaseFireblocksEvent<FireblocksTxEventPayload>
  ) {
    // we are ignoring sweeping transactions.
    if (
      isSweepingTransaction(
        payload,
        this.configService.get("FIREBLOCKS_TREASURY_ID")
      )
    ) {
      return;
    }

    if (
      (payload.data.signedBy?.length ?? 0) > 0 ||
      payload.data.destination?.type === "ONE_TIME_ADDRESS"
    ) {
      return this.handleWithdrawal(payload);
    }
    // skip processing other transactions if no asset id is found
    if (!payload?.data?.assetId) {
      return;
    }

    if (await this.isBelowMinDepositAmount(payload.data)) return;
    const cryptoConfig =
      await this.cryptoConfigService.getCryptoConfigByCurrency(
        payload.data.assetId
      );

    if (!cryptoConfig) {
      EvoLogger.warn(
        FireblocksEventHandler,
        `User Id: ${parseUserIdFromFireBlockVault(
          payload?.data
        )} attempted to deposit unsupported: ${payload.data.assetId} asset`,
        {
          payloadData: payload.data,
        }
      );
      return;
    }

    switch (payload.data.status) {
      case FireblocksTxStatus.CONFIRMING: {
        const deposit = await this.fireblocksRepository.updatePendingPayment(
          payload.data
        );

        if (deposit) {
          this.sendNotification(
            payload.data,
            NotificationContext.DEPOSIT_PENDING
          ).catch(() => {});
        }

        break;
      }

      case FireblocksTxStatus.COMPLETED: {
        const existSuccessDeposit =
          await this.fireblocksRepository.findDepositByPaymentIdAndComplete(
            payload.data.id
          );

        if (existSuccessDeposit) return;

        const userConfig = await this.siteConfigService.getSiteConfig(
          SiteConfigType.USER
        );

        const originalAmountUSD = Number(payload.data.amountUSD);

        const adjustedAmountUSD =
          originalAmountUSD * (1 - userConfig.deposit_deposit_markup_margin);

        const adjustedPayload: BaseFireblocksEvent<FireblocksTxEventPayload> = {
          ...payload,
          data: {
            ...payload.data,
            amountUSD: adjustedAmountUSD,
          },
        };

        const actuallyPaidUsd: CentsNumber = convertBalanceAmount(
          adjustedPayload.data.amountUSD
        );

        const userId = parseUserIdFromFireBlockVault(payload.data);

        if (!userId) {
          EvoLogger.warn(
            FireblocksEventHandler,
            "UserId not fount",
            payload.data
          );
          return;
        }

        const user = await this.userRepository.findUniqueUser(userId);

        if (!user) {
          EvoLogger.error(
            FireblocksEventHandler,
            `User not fount by id: ${userId}`
          );
          return;
        }

        const affInfo = await this.affiliateService.handleAffiliateCommission(
          user,
          Number(actuallyPaidUsd)
        );

        const depositBonus = await this.depositBonusService.handleDepositBonus(
          user,
          Number(actuallyPaidUsd),
          DepositPaymentType.CRYPTO
        );

        const { deposit, transaction } = await PrismaTransactional.execute(
          async () => {
            const totalDepositBonusAmount =
              depositBonus?.totalDepositBonusAmount ?? 0;
            const baseDepositAmount = actuallyPaidUsd + totalDepositBonusAmount;

            const feeInfo = calculateFee(BigInt(actuallyPaidUsd), {
              feeMode: cryptoConfig.depositFeeMode,
              percentageBasis: cryptoConfig.depositFeePercent,
              fixedFeeUsd: cryptoConfig.depositFeeFixedUsd,
            });

            const deposit =
              await this.fireblocksRepository.updateFinishedPayment(
                adjustedPayload.data,
                userId,
                {
                  affiliateCodeId: user.lastUsedAffiliateId,
                  affiliateAmount: affInfo?.affiliateAmount,
                  depositBonusInfo: depositBonus,
                },
                feeInfo
              );

            const finalDepositAmount =
              BigInt(baseDepositAmount) - feeInfo.feeAmountUsd;

            const successDepositTxId = getUuidByString(
              `${userId}-${deposit.paymentId}`
            );

            const transaction = await this.accountingService.createTransaction({
              id: successDepositTxId,
              amount: Number(finalDepositAmount),
              type: TransactionType.DEPOSIT,
              tag: TransactionTag.DEPOSIT,
              userId: deposit.userId,
              referenceId: deposit.id,
              referenceType: TransactionReferenceType.DEPOSIT,
              optionalArgs: {
                depositAmount: Number(finalDepositAmount),
              },
            });

            this.userProducer.pushUserStatsUpdate({
              userId: deposit.userId,
              isDepositedUpdated: true,
            });

            if (user && !user.excludeCommission && affInfo) {
              await this.affiliateService.updateAffiliateMetrics({
                referenceId: deposit.id,
                referenceAmount: deposit.amount,
                earnType: AffiliateEarnTypeEnum.DEPOSIT,
                amount: affInfo.affiliateAmount,
                affiliateId: user.lastUsedAffiliateId,
                percent: affInfo.affiliatePercent,
                referralId: user.id,
              });
            }

            return { deposit, transaction };
          }
        );

        PrismaTransactional.onSuccess(async () => {
          await this.accountingService.updateAfterTransactionBalances(
            transaction.id,
            transaction.userId
          );
        });

        // this.fireblocksService
        //   .sweepEthToMainVault(
        //     payload.data.destination.id,
        //     payload.data.amount.toString(),
        //     payload.data.assetId,
        //   )
        //   .catch((e) => {
        //     EvoLogger.error(FireblocksEventHandler, 'Error sweeping ETH to main vault', payload, e);
        //   });

        this.userRepository
          .provideAccessToChat(userId)
          .catch((e) =>
            EvoLogger.error(
              FireblocksEventHandler,
              "Error while providing access to the chat",
              e
            )
          );

        const totalDeposited =
          Number(user.stats.totalDeposited) + Number(deposit.usdAmount);

        if (!user.autoWithdrawals && totalDeposited >= 5000) {
          await this.userRepository.updateUniqueUser(user.id, {
            autoWithdrawals: true,
          });
        }

        if (deposit.user.email) {
          this.emailService.sendDepositSuccessEmail(
            deposit.user.email,
            payload.data.amount.toString(),
            FIREBLOCKS_CURRENCY_SYMBOL_MAP[
              payload.data.assetId as FireblocksSupportedCryptoCurrency
            ],
            deposit.user.username,
            deposit.user.isEmailValidForSending
          );
        }

        await this.customerIoService.processCustomerIoCompletedDeposit({
          userId,
          amount: actuallyPaidUsd,
          paymentType: deposit.paymentType,
        });

        await this.trafficService.sendMxHubCallback(
          user.settings?.mxHubId,
          actuallyPaidUsd
        );

        if (depositBonus?.promoCodeBonus.wasApplied) {
          this.notificationService
            .sendNotification({
              userId: deposit.userId,
              context: NotificationContext.DEPOSIT_BONUS_USED,
              metadata: {
                code: depositBonus?.promoCodeBonus.code,
                depositBonusAmount: depositBonus?.promoCodeBonus.amount,
              },
            })
            .catch((e) =>
              EvoLogger.error(
                FireblocksEventHandler,
                `Error while sending ${NotificationContext.DEPOSIT_BONUS_USED} notification on fireblocks deposit`,
                e
              )
            );
        }
        break;
      }
    }
  }

  async handleWithdrawal(
    payload: BaseFireblocksEvent<FireblocksTxEventPayload>
  ) {
    if (payload.data.destination.type === "ONE_TIME_ADDRESS") {
      switch (payload.data.status) {
        case FireblocksTxStatus.CONFIRMING: {
          await this.withdrawalRepository.updateWithdrawal(
            payload.data.externalTxId,
            {
              status: WithdrawalStatus.CONFIRMED,
              confirmations: payload.data.numOfConfirmations,
              txHash: payload.data.txHash,
            }
          );
          break;
        }
        case FireblocksTxStatus.COMPLETED: {
          const withdrawal = await this.withdrawalRepository.updateWithdrawal(
            payload.data.externalTxId,
            {
              status: WithdrawalStatus.COMPLETE,
              confirmations: payload.data.numOfConfirmations,
              txHash: payload.data.txHash,
            }
          );

          this.userProducer.pushUserStatsUpdate({
            userId: withdrawal.user.id,
            isWithdrawalUpdated: true,
          });

          await this.customerIoService.processCustomerIoCompletedWithdrawal({
            userId: withdrawal.userId,
            paymentId: withdrawal.id,
          });
          break;
        }
      }
    }
  }

  validateSignature(payload: any, signature: string) {
    const verifier = crypto.createVerify("RSA-SHA512");
    verifier.write(JSON.stringify(payload));
    verifier.end();
    const isVerified = verifier.verify(
      FIREBLOCKS_PUBLIC_KEY,
      signature,
      "base64"
    );
    if (!isVerified) {
      throw new ApiException(ApiCode.INVALID_SIGNATURE);
    }
  }

  private async isBelowMinDepositAmount(data: FireblocksTxEventPayload) {
    const { min_deposit_amount_usd_internal } =
      await this.siteConfigService.getSiteConfig(SiteConfigType.USER);
    const convertedDepositAmountUsd = convertBalanceAmount(data.amountUSD);

    const isBelowMin =
      convertedDepositAmountUsd < min_deposit_amount_usd_internal;

    EvoLogger.log(
      FireblocksEventHandler,
      `Deposit amount ${convertedDepositAmountUsd} is ${
        isBelowMin ? "below" : "above"
      } the minimum allowed ${min_deposit_amount_usd_internal}`,
      data
    );

    return isBelowMin;
  }

  private async sendNotification(
    data: FireblocksTxEventPayload,
    context: T_DepositContext
  ) {
    try {
      const userId = parseUserIdFromFireBlockVault(data);

      if (!userId) return;
      const cryptoConfig =
        await this.cryptoConfigService.getCryptoConfigByCurrency(data.assetId);
      const actuallyPaidUsd: CentsNumber = convertBalanceAmount(data.amountUSD);
      const feeInfo = calculateFee(BigInt(actuallyPaidUsd), {
        feeMode: cryptoConfig.depositFeeMode,
        percentageBasis: cryptoConfig.depositFeePercent,
        fixedFeeUsd: cryptoConfig.depositFeeFixedUsd,
      });

      const depositAmount = actuallyPaidUsd - Number(feeInfo.feeAmountUsd);
      await this.notificationService.sendNotification({
        userId,
        context,
        metadata: {
          depositAmount,
        },
      });
    } catch (error) {
      EvoLogger.error(
        FireblocksEventHandler,
        `Error while sending ${context} notification`,
        error
      );
    }
  }
}
