import { FireblocksTxEventPayload } from "./types";
import {
  BasePaymentPayload,
  DepositCreateInput,
} from "../shared/payment.types";
import { DepositStatus, DepositPaymentType, Prisma } from "@prisma/client";
import { convertBalanceAmount } from "../../shared/utils";

export interface FireblocksPaymentPayload extends BasePaymentPayload {
  destinationAddress: string;
  assetId: string;
  txHash: string;
}

export class FireblocksPaymentAdapter {
  static fromFireblocksPayload(
    payload: FireblocksTxEventPayload,
    userId: number
  ): FireblocksPaymentPayload {
    return {
      id: payload.id,
      amount: payload.amount,
      amountUSD: payload.amountUSD,
      userId,
      destinationAddress: payload.destinationAddress,
      assetId: payload.assetId,
      txHash: payload.txHash,
    };
  }

  static toPendingDepositCreate(
    payload: FireblocksPaymentPayload
  ): Prisma.DepositCreateInput {
    return {
      status: DepositStatus.PENDING,
      paymentType: DepositPaymentType.CRYPTO,
      amount: payload.amount,
      currency: payload.assetId,
      paymentId: payload.id,
      payAddress: payload.destinationAddress,
      txHash: payload.txHash,
      usdAmount: convertBalanceAmount(payload.amountUSD),
      user: {
        connect: { id: payload.userId },
      },
    };
  }

  static toCompletedDepositCreate(
    payload: FireblocksPaymentPayload
  ): Prisma.DepositCreateInput {
    return {
      status: DepositStatus.COMPLETE,
      paymentType: DepositPaymentType.CRYPTO,
      amount: payload.amount,
      currency: payload.assetId,
      paymentId: payload.id,
      payAddress: payload.destinationAddress,
      txHash: payload.txHash,
      usdAmount: convertBalanceAmount(payload.amountUSD),
      user: {
        connect: { id: payload.userId },
      },
    };
  }

  static toCompletedDepositUpdate(
    payload: FireblocksPaymentPayload
  ): Prisma.DepositUpdateInput {
    return {
      status: DepositStatus.COMPLETE,
      amount: payload.amount,
      currency: payload.assetId,
      payAddress: payload.destinationAddress,
      txHash: payload.txHash,
      usdAmount: convertBalanceAmount(payload.amountUSD),
    };
  }
}
