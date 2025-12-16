import { CrypoTokenInfo, FireblocksAssetType, TokenChainMap } from "./types";

// This is from the docs, can be a constant
export const FIREBLOCKS_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEA0+6wd9OJQpK60ZI7qnZG
jjQ0wNFUHfRv85Tdyek8+ahlg1Ph8uhwl4N6DZw5LwLXhNjzAbQ8LGPxt36RUZl5
YlxTru0jZNKx5lslR+H4i936A4pKBjgiMmSkVwXD9HcfKHTp70GQ812+J0Fvti/v
4nrrUpc011Wo4F6omt1QcYsi4GTI5OsEbeKQ24BtUd6Z1Nm/EP7PfPxeb4CP8KOH
clM8K7OwBUfWrip8Ptljjz9BNOZUF94iyjJ/BIzGJjyCntho64ehpUYP8UJykLVd
CGcu7sVYWnknf1ZGLuqqZQt4qt7cUUhFGielssZP9N9x7wzaAIFcT3yQ+ELDu1SZ
dE4lZsf2uMyfj58V8GDOLLE233+LRsRbJ083x+e2mW5BdAGtGgQBusFfnmv5Bxqd
HgS55hsna5725/44tvxll261TgQvjGrTxwe7e5Ia3d2Syc+e89mXQaI/+cZnylNP
SwCCvx8mOM847T0XkVRX3ZrwXtHIA25uKsPJzUtksDnAowB91j7RJkjXxJcz3Vh1
4k182UFOTPRW9jzdWNSyWQGl/vpe9oQ4c2Ly15+/toBo4YXJeDdDnZ5c/O+KKadc
IMPBpnPrH/0O97uMPuED+nI6ISGOTMLZo35xJ96gPBwyG5s2QxIkKPXIrhgcgUnk
tSM7QYNhlftT4/yVvYnk0YcCAwEAAQ==
-----END PUBLIC KEY-----`.replace(/\\n/g, "\n");

export enum FireblocksSupportedCryptoCurrency {
  ETH = "ETH",
  BTC = "BTC",
  LTC = "LTC",
  BTC_TEST = "BTC_TEST",
  ETH_TEST5 = "ETH_TEST5",
  MATIC_POLYGON = "MATIC_POLYGON",
  TRX = "TRX",
  TRX_USDT_S2UZ = "TRX_USDT_S2UZ",
  USDC = "USDC",
  USDT_ERC20 = "USDT_ERC20",
  SOL = "SOL",
  BNB_BSC = "BNB_BSC",
  XRP = "XRP",
  XRP_TEST = "XRP_TEST",
}

export const FIREBLOCKS_COINGECKO_ID_MAP: Record<
  FireblocksSupportedCryptoCurrency,
  string
> = {
  [FireblocksSupportedCryptoCurrency.BTC_TEST]: "bitcoin",
  [FireblocksSupportedCryptoCurrency.ETH_TEST5]: "ethereum",
  [FireblocksSupportedCryptoCurrency.ETH]: "ethereum",
  [FireblocksSupportedCryptoCurrency.BTC]: "bitcoin",
  [FireblocksSupportedCryptoCurrency.LTC]: "litecoin",
  [FireblocksSupportedCryptoCurrency.MATIC_POLYGON]: "matic-network",
  [FireblocksSupportedCryptoCurrency.TRX]: "tron",
  [FireblocksSupportedCryptoCurrency.TRX_USDT_S2UZ]: "tether",
  [FireblocksSupportedCryptoCurrency.USDC]: "usd-coin",
  [FireblocksSupportedCryptoCurrency.USDT_ERC20]: "tether",
  [FireblocksSupportedCryptoCurrency.SOL]: "solana",
  [FireblocksSupportedCryptoCurrency.BNB_BSC]: "binancecoin",
  [FireblocksSupportedCryptoCurrency.XRP]: "ripple",
  [FireblocksSupportedCryptoCurrency.XRP_TEST]: "ripple",
};

export const COINGECKO_EXCHANGE_CACHE_KEY_get = (exchange: string) =>
  `coingecko-exchange:${exchange}`;

export const FIREBLOCKS_TX_FEE_get = (assetId: string) =>
  `fireblocks-tx-fee:${assetId}`;

export const FIREBLOCKS_ASSET_TYPE_MAP: Record<
  FireblocksSupportedCryptoCurrency,
  FireblocksAssetType
> = {
  [FireblocksSupportedCryptoCurrency.BTC_TEST]: FireblocksAssetType.UTXO,
  [FireblocksSupportedCryptoCurrency.ETH_TEST5]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.BTC]: FireblocksAssetType.UTXO,
  [FireblocksSupportedCryptoCurrency.LTC]: FireblocksAssetType.UTXO,
  [FireblocksSupportedCryptoCurrency.ETH]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.MATIC_POLYGON]:
    FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.TRX]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.TRX_USDT_S2UZ]:
    FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.USDC]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.USDT_ERC20]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.SOL]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.BNB_BSC]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.XRP]: FireblocksAssetType.ACCOUNT,
  [FireblocksSupportedCryptoCurrency.XRP_TEST]: FireblocksAssetType.ACCOUNT,
};

export const FIREBLOCKS_CURRENCY_ADDRESS_VALIDATOR_MAP: Record<
  FireblocksSupportedCryptoCurrency,
  string
> = {
  [FireblocksSupportedCryptoCurrency.BTC_TEST]: "btc",
  [FireblocksSupportedCryptoCurrency.ETH_TEST5]: "eth",
  [FireblocksSupportedCryptoCurrency.ETH]: "eth",
  [FireblocksSupportedCryptoCurrency.BTC]: "btc",
  [FireblocksSupportedCryptoCurrency.LTC]: "ltc",
  [FireblocksSupportedCryptoCurrency.MATIC_POLYGON]: "matic",
  [FireblocksSupportedCryptoCurrency.TRX]: "trx",
  [FireblocksSupportedCryptoCurrency.TRX_USDT_S2UZ]: "trx",
  [FireblocksSupportedCryptoCurrency.USDC]: "eth",
  [FireblocksSupportedCryptoCurrency.USDT_ERC20]: "eth",
  [FireblocksSupportedCryptoCurrency.SOL]: "sol",
  [FireblocksSupportedCryptoCurrency.BNB_BSC]: "eth",
  [FireblocksSupportedCryptoCurrency.XRP]: "xrp",
  [FireblocksSupportedCryptoCurrency.XRP_TEST]: "xrp",
};

export const FIREBLOCKS_CURRENCY_SYMBOL_MAP: Record<
  FireblocksSupportedCryptoCurrency,
  string
> = {
  [FireblocksSupportedCryptoCurrency.BTC_TEST]: "BTC",
  [FireblocksSupportedCryptoCurrency.ETH_TEST5]: "ETH",
  [FireblocksSupportedCryptoCurrency.BTC]: "BTC",
  [FireblocksSupportedCryptoCurrency.LTC]: "LTC",
  [FireblocksSupportedCryptoCurrency.MATIC_POLYGON]: "MATIC",
  [FireblocksSupportedCryptoCurrency.TRX]: "TRX",
  [FireblocksSupportedCryptoCurrency.TRX_USDT_S2UZ]: "USDT (TRC20)",
  [FireblocksSupportedCryptoCurrency.USDC]: "USDC",
  [FireblocksSupportedCryptoCurrency.USDT_ERC20]: "USDT (ERC20)",
  [FireblocksSupportedCryptoCurrency.SOL]: "SOL",
  [FireblocksSupportedCryptoCurrency.ETH]: "ETH",
  [FireblocksSupportedCryptoCurrency.BNB_BSC]: "BNB",
  [FireblocksSupportedCryptoCurrency.XRP]: "XRP",
  [FireblocksSupportedCryptoCurrency.XRP_TEST]: "XRP (TEST)",
};

export const ADDITIONAL_FEE_PERCENTAGE = 0.2; // 20%

export const CURRENCY_CHAIN_MAP: Record<
  FireblocksSupportedCryptoCurrency,
  CrypoTokenInfo
> = {
  [FireblocksSupportedCryptoCurrency.ETH]: {
    name: "Ethereum",
    nativeCurrency: FireblocksSupportedCryptoCurrency.ETH,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.BTC]: {
    name: "Bitcoin",
    nativeCurrency: FireblocksSupportedCryptoCurrency.BTC,
    type: "native",
  },

  [FireblocksSupportedCryptoCurrency.USDT_ERC20]: {
    name: "USDT (ERC20)",
    nativeCurrency: FireblocksSupportedCryptoCurrency.ETH,
    type: "token",
  },
  [FireblocksSupportedCryptoCurrency.TRX_USDT_S2UZ]: {
    name: "USDT (TRC20)",
    nativeCurrency: FireblocksSupportedCryptoCurrency.TRX,
    type: "token",
  },
  [FireblocksSupportedCryptoCurrency.LTC]: {
    name: "Litecoin",
    nativeCurrency: FireblocksSupportedCryptoCurrency.LTC,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.BTC_TEST]: {
    name: "Bitcoin Testnet",
    nativeCurrency: FireblocksSupportedCryptoCurrency.BTC_TEST,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.ETH_TEST5]: {
    name: "Ethereum Testnet",
    nativeCurrency: FireblocksSupportedCryptoCurrency.ETH_TEST5,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.MATIC_POLYGON]: {
    name: "Polygon Matic",
    nativeCurrency: FireblocksSupportedCryptoCurrency.MATIC_POLYGON,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.TRX]: {
    name: "Tron",
    nativeCurrency: FireblocksSupportedCryptoCurrency.TRX,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.USDC]: {
    name: "USDC",
    nativeCurrency: FireblocksSupportedCryptoCurrency.ETH,
    type: "token",
  },
  [FireblocksSupportedCryptoCurrency.SOL]: {
    name: "Solana",
    nativeCurrency: FireblocksSupportedCryptoCurrency.SOL,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.BNB_BSC]: {
    name: "Binance Smart Chain",
    nativeCurrency: FireblocksSupportedCryptoCurrency.BNB_BSC,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.XRP]: {
    name: "Ripple XRP",
    nativeCurrency: FireblocksSupportedCryptoCurrency.XRP,
    type: "native",
  },
  [FireblocksSupportedCryptoCurrency.XRP_TEST]: {
    name: "Ripple XRP (Testnet)",
    nativeCurrency: FireblocksSupportedCryptoCurrency.XRP_TEST,
    type: "native",
  },
};

export const CURRENCIES_REQUIRING_TAG = [
  FireblocksSupportedCryptoCurrency.XRP,
  FireblocksSupportedCryptoCurrency.XRP_TEST,
  FireblocksSupportedCryptoCurrency.ETH_TEST5,
];
