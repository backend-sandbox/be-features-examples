import { MicroservicesBootstrap, registerQueues } from "@app/common";
import { Global, Module } from "@nestjs/common";
import { ClientsModule } from "@nestjs/microservices";
import { RpcProfileService } from "./rpc.service";

@Global()
@Module({
  imports: [
    ClientsModule.registerAsync(
      registerQueues([
        MicroservicesBootstrap.Names.AUTH_SERVICE,
        MicroservicesBootstrap.Names.RATING_SERVICE,
        MicroservicesBootstrap.Names.SOCIAL_SERVICE,
      ])
    ),
  ],
  exports: [ClientsModule, RpcProfileService],
  providers: [RpcProfileService],
})
export class ProfileRpcModule {}
