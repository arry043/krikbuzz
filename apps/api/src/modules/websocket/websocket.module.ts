import { Module } from "@nestjs/common";

import { RealtimeController } from "./realtime.controller";
import { WebsocketService } from "./websocket.service";

@Module({
  controllers: [RealtimeController],
  providers: [WebsocketService],
  exports: [WebsocketService],
})
export class WebsocketModule {}
