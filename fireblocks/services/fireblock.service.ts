import { Injectable } from "@nestjs/common";
import {
  Fireblocks,
  BasePath,
  TransferPeerPathType,
  FireblocksResponse,
  CreateTransactionResponse,
} from "@fireblocks/ts-sdk";
import {
  ADDITIONAL_FEE_PERCENTAGE,
  COINGECKO_EXCHANGE_CACHE_KEY_get,
  CURRENCY_CHAIN_MAP,
  FIREBLOCKS_ASSET_TYPE_MAP,
  FIREBLOCKS_COINGECKO_ID_MAP,
  FIREBLOCKS_TX_FEE_get,
  FireblocksSupportedCryptoCurrency,
} from "./constants";
import { ConfigService } from "../../env-config/env-config.service";
import { EvoLogger } from "@bebkovan/server-core";
import { HttpService } from "@nestjs/axios";
import { lastValueFrom } from "rxjs";
import { Cacheable } from "@type-cacheable/core";
import {
  FireblocksAssetType,
  NetworkFeeCalculationOptions,
  T_CreateFireblocksPayout,
} from "./types";
import { ApiException, ApiCode } from "../../shared/exceptions";
import { convertBalanceAmount } from "../../shared/utils";

@Injectable()
export class FireblocksService {
  fireblocks: Fireblocks;

  constructor(private config: ConfigService, private httpService: HttpService) {
    this.fireblocks = new Fireblocks({
      apiKey: this.config.get("FIREBLOCKS_API_KEY"),
      basePath: BasePath.US,
      secretKey: Buffer.from(
        this.config.get("FIREBLOCKS_PRIVATE_KEY"),
        "base64"
      )
        .toString("ascii")
        .replace(/\\n/g, "\n"),
    });
  }

  async unhideValutAccount(vaultAccountId: string) {
    return this.fireblocks.vaults.unhideVaultAccount({
      vaultAccountId,
    });
  }

  async getVaultById(vaultAccountId: string) {
    return this.fireblocks.vaults.getVaultAccount({
      vaultAccountId,
    });
  }

  async sweepEthToMainVault(
    userVaultId: string,
    amount: string,
    assetId: string
  ) {
    await this.fireblocks.transactions.createTransaction({
      transactionRequest: {
        amount,
        assetId,
        source: {
          type: TransferPeerPathType.VaultAccount,
          id: userVaultId,
        },
        destination: {
          type: TransferPeerPathType.VaultAccount,
          id: this.config.get("FIREBLOCKS_TREASURY_ID"),
        },
      },
    });
  }

  //user_id_vault
  private async createDepositAccount(userId: number): Promise<string> {
    try {
      const vault = await this.fireblocks.vaults.createVaultAccount({
        createVaultAccountRequest: {
          name: `user_id_${userId}`,
          autoFuel: true,
        },
      });

      return vault.data.id;
    } catch (error) {
      EvoLogger.error(
        FireblocksService,
        `Could not create Fireblocks vault for user with id: ${userId}`,
        error
      );
    }
  }

  private async getDepositAddress(
    userId: number,
    vaultAccountId: string,
    assetId: string
  ) {
    try {
      const addresses = await this.fireblocks.vaults.createVaultAccountAsset({
        vaultAccountId,
        assetId,
        createAssetsRequest: {
          eosAccountName: userId.toString(),
        },
      });
      return addresses.data;
    } catch (error) {
      EvoLogger.error(
        FireblocksService,
        "Could get Fireblocks Deposit address",
        error
      );
    }
  }

  async createUTXODepositAddress(userId: number, assetId: string) {
    try {
      const address =
        await this.fireblocks.vaults.createVaultAccountAssetAddress({
          vaultAccountId: "0",
          assetId,
          createAddressRequest: {
            description: `user_id_${userId}`,
            customerRefId: userId.toString(),
          },
        });

      return address.data;
    } catch (error) {
      EvoLogger.error(
        FireblocksService,
        `Could not get Fireblocks UTXO Asset ${assetId} Deposit address`,
        error
      );
    }
  }

  async createUserDepositAddress(
    userId: number,
    assetId: string,
    testMode: boolean = false
  ): Promise<{
    vaultId: string;
    address: string;
    testMode?: boolean;
  }> {
    if (
      !FIREBLOCKS_ASSET_TYPE_MAP[assetId as FireblocksSupportedCryptoCurrency]
    ) {
      EvoLogger.error(
        FireblocksService,
        `Could not find asset type for assetId: ${assetId}`
      );
      return null;
    }

    if (testMode) {
      EvoLogger.log(
        FireblocksService,
        `Test mode enabled for createUserDepositAddress for userId: ${userId}, assetId: ${assetId}. Returning mock address.`
      );
      return {
        vaultId: "0",
        address: "0x0000000000000000000000000000000000000000", // Null address
        testMode: true,
      };
    }

    if (
      FIREBLOCKS_ASSET_TYPE_MAP[
        assetId as FireblocksSupportedCryptoCurrency
      ] === FireblocksAssetType.ACCOUNT
    ) {
      const vaultAccountId = await this.createDepositAccount(userId);
      const address = await this.getDepositAddress(
        userId,
        vaultAccountId,
        assetId
      );
      return {
        vaultId: address.id,
        address: address.address,
      };
    }

    const utxoAddress = await this.createUTXODepositAddress(userId, assetId);

    return {
      vaultId: utxoAddress.bip44AddressIndex.toString(),
      address: utxoAddress.address,
    };
  }

  @Cacheable({
    cacheKey: (args: any[]) => COINGECKO_EXCHANGE_CACHE_KEY_get(args[0]),
    ttlSeconds: 300,
  })
  async getExchangeRate(assetId: string, testMode: boolean = false) {
    if (testMode) {
      return 1;
    }

    const coingeckoId =
      FIREBLOCKS_COINGECKO_ID_MAP[assetId as FireblocksSupportedCryptoCurrency];
    if (!coingeckoId) {
      EvoLogger.warn(
        FireblocksService,
        `Could not find coingecko id for assetId: ${assetId}`
      );
      return 0;
    }
    try {
      const response = await lastValueFrom(
        this.httpService.get(
          `https://pro-api.coingecko.com/api/v3/simple/price?ids=${coingeckoId}&vs_currencies=usd`,
          {
            headers: {
              "x-cg-pro-api-key": this.config.get("COINGECKO_API_KEY"),
            },
          }
        )
      );

      const price = response.data[coingeckoId]?.usd;
      if (typeof price !== "number") {
        EvoLogger.error(
          FireblocksService,
          `Failed to get price for Fireblocks asset ID ${assetId}`
        );
        return 0;
      }
      return price;
    } catch (error) {
      EvoLogger.error(
        FireblocksService,
        `Unable to get Coingecko exchange rate for coingecko asset id: ${coingeckoId}`,
        error
      );
    }
  }

  async createFireblocksPayout({
    userId,
    amount,
    assetId,
    address,
    externalTxId,
    tag,
  }: T_CreateFireblocksPayout): Promise<
    FireblocksResponse<CreateTransactionResponse>
  > {
    try {
      return this.fireblocks.transactions.createTransaction({
        transactionRequest: {
          assetId,
          amount,
          source: {
            type: TransferPeerPathType.VaultAccount,
            id: this.config.get("FIREBLOCKS_TREASURY_ID"),
          },
          destination: {
            type: TransferPeerPathType.OneTimeAddress,
            oneTimeAddress: {
              address: address,
              tag: tag,
            },
          },
          treatAsGrossAmount: true,
          externalTxId,
          note: `Payout for user ${userId}`,
        },
      });
    } catch (error) {
      EvoLogger.error(FireblocksService, "Could not create Fireblocks payout", {
        error,
      });
    }
  }

  async getFireblocksNetworkFee(assetId: string): Promise<any> {
    try {
      const fee = await this.fireblocks.transactions.estimateNetworkFee({
        assetId,
      });
      EvoLogger.log(
        "getFireblocksNetworkFee",
        `[DEBUG FIREBLOCKS NETWORK FEE] Got network fee for ${assetId}`,
        fee
      );

      return fee.data;
    } catch (error) {
      EvoLogger.error(
        FireblocksService,
        `Could not get estimate tx fee for: ${assetId}`,
        error
      );
    }
  }

  @Cacheable({
    cacheKey: (args: any[]) => FIREBLOCKS_TX_FEE_get(args[0]),
    ttlSeconds: 60,
  })
  async calculateNetworkFee(
    currency: FireblocksSupportedCryptoCurrency,
    options: NetworkFeeCalculationOptions = {}
  ): Promise<number> {
    const {
      priority = "high",
      markupPercentage = ADDITIONAL_FEE_PERCENTAGE,
      testMode = false,
      transferType = "native",
    } = options;

    if (testMode) {
      return 0;
    }

    const networkFee = await this.getFireblocksNetworkFee(currency);

    let feeInCrypto: number;

    if (FIREBLOCKS_ASSET_TYPE_MAP[currency] === FireblocksAssetType.UTXO) {
      const txSize = 250; // default for utxo transfers
      const feePerByte = Number(networkFee[priority].feePerByte);
      const totalFeeInSatoshis = feePerByte * txSize;
      feeInCrypto = totalFeeInSatoshis / 1e8;
    } else if (currency === FireblocksSupportedCryptoCurrency.SOL) {
      // SOL has only the networkFee, so gas calculation cannot be made
      feeInCrypto = Number(networkFee[priority].networkFee);
    } else {
      const baseGasPrice = Number(networkFee[priority].gasPrice);
      // native transfer, just sends. So limit is usually around 21000, tokens does a contract call, so limit is higher
      const gasLimit = transferType === "native" ? 21000 : 60000;
      feeInCrypto = (baseGasPrice * gasLimit) / 1e9;
    }

    feeInCrypto += feeInCrypto * markupPercentage;

    return feeInCrypto;
  }

  public async getCoinFees({
    currency,
    markup,
    testMode,
  }: {
    currency: FireblocksSupportedCryptoCurrency;
    markup: number;
    testMode: boolean;
  }): Promise<{ feeInUsd: number; exchangeRate: number }> {
    const tokenExchangeRate = await this.getExchangeRate(currency, testMode);
    const currencyInfo = CURRENCY_CHAIN_MAP[currency];

    EvoLogger.log(
      "calculateNetworkFee",
      `[DEBUG FIREBLOCKS FEE] Received exchange rate for ${currency}, type ${currencyInfo.type}`,
      { tokenExchangeRate }
    );
    if (!tokenExchangeRate || !isFinite(tokenExchangeRate)) {
      throw new ApiException(ApiCode.UNABLE_TO_GET_EXCHANGE_RATE);
    }

    if (currencyInfo.type === "token") {
      const nativeChainRate = await this.getExchangeRate(
        currencyInfo.nativeCurrency,
        testMode
      );
      EvoLogger.log(
        "calculateNetworkFee",
        `[DEBUG FIREBLOCKS FEE] Native ${currencyInfo.nativeCurrency} of ${currency} exchange rate`,
        {
          tokenExchangeRate,
          nativeExchangeRate: nativeChainRate,
        }
      );
      const feeInNativeCurrency = await this.calculateNetworkFee(
        currencyInfo.nativeCurrency,
        {
          priority: "high",
          markupPercentage: markup,
          testMode: testMode,
          transferType: currencyInfo.type,
        }
      );

      EvoLogger.log(
        "calculateNetworkFee",
        `[DEBUG FIREBLOCKS FEE] Tx Fee for ${currency} in native token ${currencyInfo.nativeCurrency}`,
        {
          feeInNativeCurrency,
        }
      );

      return {
        feeInUsd: convertBalanceAmount(feeInNativeCurrency * nativeChainRate),
        exchangeRate: tokenExchangeRate,
      };
    }

    const feeInCrypto = await this.calculateNetworkFee(currency, {
      priority: "high",
      markupPercentage: markup,
      testMode: testMode,
      transferType: currencyInfo.type,
    });

    return {
      feeInUsd: convertBalanceAmount(feeInCrypto * tokenExchangeRate),
      exchangeRate: tokenExchangeRate,
    };
  }

  async resendFireblocksWebhookByTxId(txId: string) {
    try {
      await this.fireblocks.webhooks.resendTransactionWebhooks({
        resendTransactionWebhooksRequest: {
          resendCreated: true,
          resendStatusUpdated: true,
        },
        txId,
      });

      return {
        success: true,
        message: `Webhook for transaction ${txId} has been resent successfully`,
      };
    } catch (error) {
      if (error && error.response) {
        const responseData = error.response.data;
        if (responseData && responseData.message) {
          throw new ApiException(ApiCode.NOT_FOUND, `${responseData.message}`);
        }
      }
      EvoLogger.error(
        FireblocksService,
        `Could not resend Fireblocks webhook by txId: ${txId}`,
        error
      );
    }
  }

  async resendFailedWebhooks() {
    try {
      const failedWebhooks = await this.fireblocks.webhooks.resendWebhooks();
      return {
        success: true,
        message: `Resent ${failedWebhooks.data.messagesCount} failed webhooks`,
      };
    } catch (error) {
      EvoLogger.error(
        FireblocksService,
        "Could not resend failed webhooks",
        error
      );
    }
  }
}
