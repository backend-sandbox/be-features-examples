import { EvoLogger } from '@bebkovan/server-core';
import { AbstractCryptoAddressValidator } from '../address-validator';
import { FIREBLOCKS_CURRENCY_ADDRESS_VALIDATOR_MAP } from './constants';
import { BaseFireblocksEvent, FireblocksTxEventPayload } from './types';
import { TransferPeerPathType } from '@fireblocks/ts-sdk';

export const parseUserIdFromFireBlockVault = (payload: FireblocksTxEventPayload) => {
  let userId: number | null = null;

  if (payload.destination?.name) {
    const parts = payload.destination.name.split('_');
    userId = Number(parts[2]);
  }

  if (!userId && payload.destinationAddressDescription) {
    const parts = payload.destinationAddressDescription.split('_');
    userId = Number(parts[2]);
  }

  if (!userId) {
    EvoLogger.warn(
      FireblocksCryptoAddressValidator,
      `Could not parse user id from Fireblocks payload`,
      {
        payload,
      },
    );
  }
  return userId;
};

class FireblocksCryptoAddressValidator extends AbstractCryptoAddressValidator {
  constructor() {
    super(FIREBLOCKS_CURRENCY_ADDRESS_VALIDATOR_MAP);
  }
}

export const fireblocksCryptoAddressValidator = new FireblocksCryptoAddressValidator();

export const isSweepingTransaction = (
  txData: BaseFireblocksEvent<FireblocksTxEventPayload>,
  treasuryVaultId: string,
): boolean => {
  return (
    txData.type === TransferPeerPathType.VaultAccount &&
    txData.data.destination.type === TransferPeerPathType.VaultAccount &&
    txData.data.destination.id === treasuryVaultId
  );
};
