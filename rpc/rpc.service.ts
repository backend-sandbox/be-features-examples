import { MicroservicesBootstrap } from "@app/common";
import { Inject, Injectable, OnModuleInit } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { catchError, firstValueFrom, of, tap } from "rxjs";
import {
  ServiceName,
  MessageOperationName,
  MessageOperationData,
  EventOperationName,
  EventOperationData,
} from "./models/request.patern";

/**
 * RpcReportService is responsible for handling inter-service communication using both
 * message-based patterns (request-response) and event-based patterns (fire-and-forget).
 * It abstracts away the complexities of sending RPC requests and emitting events to other microservices.
 */
@Injectable()
export class RpcProfileService {
  /**
   * Maintains a map of available services to their respective ClientProxy instances.
   */
  private readonly services: Record<ServiceName, ClientProxy>;

  /**
   * Injects the required services via ClientProxy instances for communication.
   * @param userClient ClientProxy for the AUTH_SERVICE.
   * @param userRating ClientProxy for the RATING_SERVICE.
   * @param userRequest ClientProxy for the REQUEST_SERVICE.
   */
  constructor(
    @Inject(MicroservicesBootstrap.Names.AUTH_SERVICE)
    private readonly userClient: ClientProxy,
    @Inject(MicroservicesBootstrap.Names.RATING_SERVICE)
    private readonly userRating: ClientProxy,
    @Inject(MicroservicesBootstrap.Names.SOCIAL_SERVICE)
    private readonly userSocial: ClientProxy
  ) {
    this.services = {
      auth: this.userClient,
      rating: this.userRating,
      social: this.userSocial,
    };
  }

  /**
   * Sends a message to the specified service using a request-response pattern.
   * This is used when expecting a response back from the service.
   *
   * @template S The type of service being used.
   * @template O The type of operation being performed.
   * @param service The service name (e.g., 'auth', 'rating').
   * @param operation The operation name to invoke on the service.
   * @param data The data to send with the message.
   * @returns A Promise that resolves to the response from the service or `null` in case of an error.
   * @throws Will throw an error if the specified service is not available.
   */
  async performMessageOperation<
    S extends ServiceName,
    O extends MessageOperationName<S>
  >(service: S, operation: O, data: MessageOperationData<S, O>) {
    const serviceInstance = this.services[service];
    if (!serviceInstance) {
      throw new Error(`Service ${service} is not available.`);
    }

    const rpcRequest = serviceInstance.send(operation as string, data).pipe(
      tap((response: any) => response),
      catchError((error) => {
        console.error("RPC send error:", error);
        return of(null); // Gracefully handle any errors
      })
    );

    return await firstValueFrom(rpcRequest);
  }

  /**
   * Emits an event to the specified service using a fire-and-forget pattern.
   * This method is used when you do not need a response from the service, but want to trigger some action.
   *
   * @template S The type of service being used.
   * @template O The type of event being emitted.
   * @param service The service name (e.g., 'auth', 'rating').
   * @param eventPattern The event pattern to emit.
   * @param data The data to send with the event.
   * @throws Will throw an error if the specified service is not available.
   */
  async emitEvent<S extends ServiceName, O extends EventOperationName<S>>(
    service: S,
    eventPattern: O,
    data: EventOperationData<S, O>
  ) {
    const serviceInstance = this.services[service];
    if (!serviceInstance) {
      throw new Error(`Service ${service} is not available.`);
    }

    try {
      serviceInstance.emit(eventPattern as string, data);
      console.log(
        `Event emitted to ${service} with pattern: ${eventPattern.toString()}`
      );
    } catch (error) {
      console.error(`Failed to emit event: ${error.message}`);
    }
  }
}
