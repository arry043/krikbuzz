import { CanActivate, type ExecutionContext, HttpStatus, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { ERROR_CODES } from "@krikbuzz/contracts";
import type { UserRoleValue } from "@krikbuzz/database";

import { AppApiException } from "../../../common/exceptions/api.exception";
import { ROLES_KEY } from "../auth.constants";
import type { AuthenticatedRequest } from "../types/auth.types";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRoleValue[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.authUser;

    if (!user) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_REQUIRED,
        "Authentication is required.",
      );
    }

    if (!requiredRoles.includes(user.role)) {
      const requiresAdmin = requiredRoles.includes("admin");
      throw new AppApiException(
        HttpStatus.FORBIDDEN,
        requiresAdmin ? ERROR_CODES.ADMIN_REQUIRED : ERROR_CODES.FORBIDDEN,
        requiresAdmin
          ? "Administrator privileges are required."
          : "You do not have permission to perform this action.",
      );
    }

    return true;
  }
}
