import * as path from 'node:path';
import * as fs from 'node:fs/promises';

import { Injectable } from '@nestjs/common';
import { EvoLogger } from '@bebkovan/server-core';
import { ConfigService } from '../../env-config/env-config.service';
import { FireblocksService } from './fireblock.service';
import { TransactionRequestFeeLevelEnum, TransferPeerPathType } from '@fireblocks/ts-sdk';
import { SweepLog, SweepResult } from './types';

const MIN_SWEEP_THRESHOLD_USD = 50;

@Injectable()
export class FireblocksSweepService {
  private readonly logFile = 'logs/latest-sweep.json';

  constructor(
    private readonly fireblocksService: FireblocksService,
    private readonly configService: ConfigService,
  ) {}

  async performCompleteSweep() {
    EvoLogger.log(FireblocksSweepService, 'Starting vault sweep');
    const sweepResults: Record<string, SweepResult[]> = {};
    const PAGE_SIZE = 100;
    const omnibusVaultId = this.configService.get('FIREBLOCKS_TREASURY_ID');

    try {
      let pageResponse = await this.fireblocksService.fireblocks.vaults.getPagedVaultAccounts({
        namePrefix: 'user',
        limit: PAGE_SIZE,
      });

      for (let page = 0; pageResponse.data.accounts.length > 0; page++) {
        for (const vault of pageResponse.data.accounts) {
          if (!vault.assets?.length) continue;

          for (const asset of vault.assets) {
            if (!asset.available || parseFloat(asset.available) <= 0) continue;

            try {
              const exchangeRate = await this.fireblocksService.getExchangeRate(asset.id);
              if (!exchangeRate) continue;

              const amountInUsd = parseFloat(asset.available) * exchangeRate;

              if (amountInUsd < MIN_SWEEP_THRESHOLD_USD) continue;

              const tx = await this.fireblocksService.fireblocks.transactions.createTransaction({
                transactionRequest: {
                  assetId: asset.id,
                  source: { type: TransferPeerPathType.VaultAccount, id: vault.id },
                  destination: { type: TransferPeerPathType.VaultAccount, id: omnibusVaultId },
                  amount: asset.available,
                  note: `Sweep: ${vault.name} - ${asset.id}`,
                  feeLevel: TransactionRequestFeeLevelEnum.Low,
                },
              });

              if (!sweepResults[asset.id]) {
                sweepResults[asset.id] = [];
              }

              sweepResults[asset.id].push({
                userId: Number(vault.name.replace('user-', '')),
                vaultId: vault.id,
                transactionId: tx.data.id,
                amount: asset.available,
                amountInUsd,
                currency: asset.id,
              });
            } catch (error) {
              EvoLogger.error(
                FireblocksSweepService,
                `Sweep failed for ${asset.id} in vault ${vault.id}`,
                error,
              );
            }
          }
        }

        if (!pageResponse.data.paging?.after) break;
        pageResponse = await this.fireblocksService.fireblocks.vaults.getPagedVaultAccounts({
          namePrefix: 'user',
          limit: PAGE_SIZE,
          after: pageResponse.data.paging.after,
        });
      }

      const logData: SweepLog = {
        lastRun: new Date().toISOString(),
        results: sweepResults,
        summary: this.generateSummary(sweepResults),
      };

      await fs.mkdir(path.dirname(this.logFile), { recursive: true });
      await fs.writeFile(this.logFile, JSON.stringify(logData, null, 2));

      return {
        status: 'success',
        data: logData,
      };
    } catch (error) {
      EvoLogger.error(FireblocksSweepService, 'Sweep failed', error);
      throw error;
    }
  }

  private generateSummary(results: Record<string, SweepResult[]>) {
    const summary = {
      totalTransactions: 0,
      totalUsdValue: 0,
      currencySummary: {} as Record<string, { transactions: number; totalUsdValue: number }>,
    };

    for (const [currency, transactions] of Object.entries(results)) {
      const totalUsdValue = transactions.reduce((sum, tx) => sum + tx.amountInUsd, 0);
      summary.totalTransactions += transactions.length;
      summary.totalUsdValue += totalUsdValue;
      summary.currencySummary[currency] = {
        transactions: transactions.length,
        totalUsdValue,
      };
    }

    return summary;
  }

  async getLatestLog(): Promise<SweepLog> {
    try {
      const content = await fs.readFile(this.logFile, 'utf8');
      return JSON.parse(content);
    } catch (error) {
      EvoLogger.error(FireblocksSweepService, 'Failed to read sweep log', error);
      return null;
    }
  }
}
