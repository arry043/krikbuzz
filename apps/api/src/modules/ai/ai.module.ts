import { Module } from "@nestjs/common";
import { AiDiagnosticsController } from "./ai-diagnostics.controller";

@Module({
  controllers: [AiDiagnosticsController],
})
export class AiModule {}
