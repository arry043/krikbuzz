import type { AuthenticatedUser, UserPreferences } from "@krikbuzz/contracts";
import type { Request } from "express";

export interface AccessTokenPayload {
  sub: string;
  role: "fan" | "admin";
  sid: string;
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}

export interface AuthUserContext extends AuthenticatedUser {
  sessionId: string;
  family: string;
  preferences: UserPreferences;
  restrictedUntil: Date | null;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUserContext;
  requestId?: string;
}
