import { FireblocksTxEventPayload } from "./types";

export class FireblocksDepositAlreadyCompletedException extends Error {
  constructor(payload: FireblocksTxEventPayload) {
    super(
      `Deposit with paymentId: ${payload.id} has already been completed. That log usually doesn't mean something bad.`
    );
  }
}
