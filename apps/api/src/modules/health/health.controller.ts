import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";

import type { HealthResponse, ReadinessResponse } from "@krikbuzz/contracts";

import { DEPENDENCY_PROBE_TOKEN } from "../../config/app-config.tokens";
import { Public } from "../auth/decorators/public.decorator";
import type { DependencyProbe } from "./dependency-probe.service";

@Public()
@Controller("health")
export class HealthController {
  constructor(
    @Inject(DEPENDENCY_PROBE_TOKEN)
    private readonly probe: DependencyProbe,
  ) {}

  /**
   * Required exact liveness contract (API_CONTRACT.md Section 2).
   * Must return HTTP 200 with exact body {"status":"ok"} and no wrapper.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getHealth(): HealthResponse {
    return { status: "ok" };
  }

  /**
   * Operational readiness check for PostgreSQL and Redis dependencies.
   * Liveness remains independent of readiness.
   */
  @Get("ready")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async getReadiness(): Promise<ReadinessResponse> {
    const checks = await this.probe.check();
    const isReady = checks.postgres === "ok" && checks.redis === "ok";

    if (!isReady) {
      throw new ServiceUnavailableException({
        status: "not_ready",
        checks,
      });
    }

    return { status: "ready" };
  }
}
