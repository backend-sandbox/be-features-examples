import { Deposit } from '@prisma/client';
import { FireblocksSupportedCryptoCurrency } from './constants';

export enum FireblocksTxStatus {
  SUBMITTED = 'SUBMITTED',
  QUEUED = 'QUEUED',
  CONFIRMING = 'CONFIRMING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
}

export enum FireblocksAssetType {
  UTXO = 'UTXO',
  ACCOUNT = 'ACCOUNT',
}
export interface BaseFireblocksEvent<T> {
  type: string;
  data: T;
}

export interface FireblocksTxEventPayload {
  id: string;
  createdAt: number;
  lastUpdated: number;
  assetId: string;
  source: {
    id: string;
    type: string;
    name: string;
    subType: string;
  };
  destination: {
    id: string;
    type: string;
    name: string;
    subType: string;
  };
  amount: number;
  networkFee: number;
  netAmount: number;
  sourceAddress: string;
  destinationAddress: string;
  destinationAddressDescription: string;
  destinationTag: string;
  status: string;
  txHash: string;
  subStatus: string;
  signedBy: string[];
  createdBy: string;
  rejectedBy: string;
  amountUSD: number;
  addressType: string;
  note: string;
  exchangeTxId: string;
  requestedAmount: number;
  feeCurrency: string;
  operation: string;
  customerRefId: string;
  numOfConfirmations: number;
  amountInfo: {
    amount: string;
    requestedAmount: string;
    netAmount: string;
    amountUSD: string;
  };
  feeInfo: {
    networkFee: string;
    gasPrice: string;
  };
  destinations: any[];
  externalTxId: string;
  blockInfo: {
    blockHeight: string;
    blockHash: string;
  };
  signedMessages: any[];
  index: number;
  assetType: string;
}

export type FireblocksTxFeePriority = 'low' | 'medium' | 'high';

export type NetworkFeeCalculationOptions = {
  priority?: FireblocksTxFeePriority;
  markupPercentage?: number;
  testMode?: boolean;
  transferType?: ChainTokenType;
};

export type ChainTokenType = 'native' | 'token';
export type TokenChainMap = {
  nativeCurrency: FireblocksSupportedCryptoCurrency;
  type: ChainTokenType;
};

// Sweep related
export interface SweepResult {
  userId: number;
  vaultId: string;
  transactionId: string;
  amount: string;
  amountInUsd: number;
  currency: string;
}

export type SweepStatus = 'initiated' | 'in_progress' | 'success' | 'no_data' | 'error';

export interface SweepLog {
  lastRun: string;
  results: Record<string, SweepResult[]>;
  summary: {
    totalTransactions: number;
    totalUsdValue: number;
    currencySummary: Record<
      string,
      {
        transactions: number;
        totalUsdValue: number;
      }
    >;
  };
}

export interface SweepResponse {
  status: SweepStatus;
  message?: string;
  data?: SweepLog;
}

export type CrypoTokenInfo = TokenChainMap & {
  name: string;
};

export type T_CreateFireblocksPayout = {
  userId: number;
  amount: string;
  assetId: string;
  address: string;
  externalTxId: string;
  tag?: string;
};
