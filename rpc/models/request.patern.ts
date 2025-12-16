import { UserEntity } from "@app/common";
import {
  RequestsEnum,
  RequestsStatusEnum,
} from "@app/common/contracts/requests";

export namespace ProfileRPC {
  export interface TakeUserInfo {
    user: number[];
    fields?: string[];
    relations?: string[];
  }

  export interface UpdateIntegrity {
    user: number;
    addIntegrity: number;
  }

  export interface ManyRequest {
    type: RequestsEnum;
    status: RequestsStatusEnum;
    uid: number;
  }

  export interface CreateUserRating {
    user: UserEntity;
  }
}

// type: RequestsEnum.friend_invite,
// status: RequestsStatusEnum.open,
// uid: user.id,

/**
 * ServiceOperations define the operations that can be performed on different services.
 * Each service contains message patterns for request-response communication
 * and event patterns for fire-and-forget communication.
 */
export type ServiceOperations = {
  auth: {
    messagePatterns: {
      take_users_info: ProfileRPC.TakeUserInfo;
    };
    eventPatterns: {
      user_logged_in: { userId: number };
    };
  };
  social: {
    messagePatterns: {
      get_many_request: ProfileRPC.ManyRequest;
    };
  };
  rating: {
    messagePatterns: {
      create_rating: ProfileRPC.CreateUserRating;
    };
    eventPatterns: {
      update_integrity: ProfileRPC.UpdateIntegrity[];
    };
  };
};

/**
 * Utility type to extract available keys only if `messagePatterns` exists.
 */
type HasMessagePatterns<S extends ServiceName> =
  "messagePatterns" extends keyof ServiceOperations[S]
    ? keyof ServiceOperations[S]["messagePatterns"]
    : never;

/**
 * Utility type to extract available keys only if `eventPatterns` exists.
 */
type HasEventPatterns<S extends ServiceName> =
  "eventPatterns" extends keyof ServiceOperations[S]
    ? keyof ServiceOperations[S]["eventPatterns"]
    : never;

/**
 * Extracts the names of the available services.
 * This allows type-safe operations on services like `auth` and `rating`.
 */
export type ServiceName = keyof ServiceOperations;

/**
 * Extracts the available message pattern operations for a given service,
 * or returns `never` if `messagePatterns` does not exist.
 * @template S The service for which operations are being extracted.
 */
export type MessageOperationName<S extends ServiceName> = HasMessagePatterns<S>;

/**
 * Extracts the available event pattern operations for a given service,
 * or returns `never` if `eventPatterns` does not exist.
 * @template S The service for which operations are being extracted.
 */
export type EventOperationName<S extends ServiceName> = HasEventPatterns<S>;

/**
 * Defines the structure of data that should be sent with a message operation.
 * Uses a conditional check to ensure `messagePatterns` exists.
 * @template S The service for which data is being structured.
 * @template O The operation for which data is being structured.
 */
export type MessageOperationData<
  S extends ServiceName,
  O extends MessageOperationName<S>
> = "messagePatterns" extends keyof ServiceOperations[S]
  ? O extends keyof ServiceOperations[S]["messagePatterns"]
    ? ServiceOperations[S]["messagePatterns"][O]
    : never
  : never;

/**
 * Defines the structure of data that should be sent with an event operation.
 * Uses a conditional check to ensure `eventPatterns` exists.
 * @template S The service for which data is being structured.
 * @template O The operation for which data is being structured.
 */
export type EventOperationData<
  S extends ServiceName,
  O extends EventOperationName<S>
> = "eventPatterns" extends keyof ServiceOperations[S]
  ? O extends keyof ServiceOperations[S]["eventPatterns"]
    ? ServiceOperations[S]["eventPatterns"][O]
    : never
  : never;
