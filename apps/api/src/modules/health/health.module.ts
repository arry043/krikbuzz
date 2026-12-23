import { Module } from "@nestjs/common";

import { DEPENDENCY_PROBE_TOKEN } from "../../config/app-config.tokens";
import { InfrastructureDependencyProbe } from "./dependency-probe.service";
import { HealthController } from "./health.controller";

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: DEPENDENCY_PROBE_TOKEN,
      useClass: InfrastructureDependencyProbe,
    },
  ],
})
export class HealthModule {}
