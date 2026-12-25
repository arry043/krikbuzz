import { Body, Controller, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import {
  AdminResolveReportRequestSchema,
  AdminRestrictUserRequestSchema,
  AdminSimulatorStepRequestSchema,
  type AdminResolveReportRequest,
  type AdminRestrictUserRequest,
  type AdminSimulatorStepRequest,
} from "@krikbuzz/contracts";
import { RequestId } from "../../common/decorators/request-id.decorator";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Roles } from "../auth/decorators/roles.decorator";
import type { AuthUserContext } from "../auth/types/auth.types";
import { AdminService } from "./admin.service";

@Roles("admin")
@Controller("admin")
export class AdminController {
  constructor(@Inject(AdminService) private readonly adminService: AdminService) {}

  @Get("reports")
  getReports(@Query("status") status?: string, @Query("limit") limit?: string) {
    const parsedLimit = limit && /^\d+$/.test(limit) ? Number(limit) : undefined;
    return this.adminService.getReports(status, parsedLimit);
  }

  @Patch("reports/:id")
  resolveReport(
    @Param("id") reportId: string,
    @CurrentUser() admin: AuthUserContext,
    @RequestId() requestId: string,
    @Body(new ZodValidationPipe(AdminResolveReportRequestSchema))
    body: AdminResolveReportRequest,
  ) {
    return this.adminService.resolveReport({
      reportId,
      actorId: admin.id,
      action: body.action,
      reason: body.reason,
      requestId,
    });
  }

  @Get("users")
  getUsers(@Query("q") q?: string, @Query("limit") limit?: string) {
    const parsedLimit = limit && /^\d+$/.test(limit) ? Number(limit) : undefined;
    return this.adminService.getUsers(q, parsedLimit);
  }

  @Post("users/:id/restriction")
  restrictUser(
    @Param("id") targetUserId: string,
    @CurrentUser() admin: AuthUserContext,
    @RequestId() requestId: string,
    @Body(new ZodValidationPipe(AdminRestrictUserRequestSchema))
    body: AdminRestrictUserRequest,
  ) {
    return this.adminService.restrictUser({
      targetUserId,
      actorId: admin.id,
      durationMinutes: body.durationMinutes,
      reason: body.reason,
      requestId,
    });
  }

  @Get("matches/:id")
  getMatchInspection(@Param("id") matchId: string) {
    return this.adminService.getMatchInspection(matchId);
  }

  @Post("simulator/step")
  stepSimulator(
    @CurrentUser() admin: AuthUserContext,
    @RequestId() requestId: string,
    @Body(new ZodValidationPipe(AdminSimulatorStepRequestSchema))
    body: AdminSimulatorStepRequest,
  ) {
    return this.adminService.stepSimulator({
      matchId: body.matchId,
      commandId: body.commandId,
      expectedCycleId: body.expectedCycleId,
      expectedSeq: body.expectedSeq,
      reason: body.reason,
      actorId: admin.id,
      requestId,
    });
  }

  @Get("audit-logs")
  getAuditLogs(@Query("limit") limit?: string) {
    const parsedLimit = limit && /^\d+$/.test(limit) ? Number(limit) : undefined;
    return this.adminService.getAuditLogs(parsedLimit);
  }

  @Get("system")
  getSystemDiagnostics() {
    return this.adminService.getSystemDiagnostics();
  }
}
