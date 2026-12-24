import { Controller, Get, Inject } from "@nestjs/common";

import { Roles } from "../auth/decorators/roles.decorator";
import { WebsocketService } from "./websocket.service";

@Controller("realtime")
export class RealtimeController {
  constructor(@Inject(WebsocketService) private readonly wsService: WebsocketService) {}

  @Get("diagnostics")
  @Roles("admin")
  getDiagnostics() {
    return this.wsService.getDiagnostics();
  }
}
