import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { CookieOptions, Request, Response } from "express";

import type { ApiEnv } from "@krikbuzz/config";
import {
  LoginRequestSchema,
  SignupRequestSchema,
  UpdateProfileRequestSchema,
  type AuthMeResponse,
  type AuthSessionResponse,
  type LoginRequest,
  type SignupRequest,
  type UpdateProfileRequest,
  type UpdateProfileResponse,
} from "@krikbuzz/contracts";
import { normalizeEmail } from "@krikbuzz/database";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { API_ENV_TOKEN } from "../../config/app-config.tokens";
import { UsersService } from "../users/users.service";
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  SESSION_HINT_COOKIE_NAME,
  SESSION_HINT_COOKIE_PATH,
} from "./auth.constants";
import { AuthService } from "./auth.service";
import { CurrentUser } from "./decorators/current-user.decorator";
import { Public } from "./decorators/public.decorator";
import { AuthRateLimitService } from "./services/auth-rate-limit.service";
import type { AuthUserContext } from "./types/auth.types";

@Controller("auth")
export class AuthController {
  constructor(
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(UsersService) private readonly usersService: UsersService,
    @Inject(AuthRateLimitService) private readonly rateLimitService: AuthRateLimitService,
  ) {}

  private buildRefreshCookieOptions(expiresAt?: Date): CookieOptions {
    return {
      httpOnly: true,
      secure: this.env.NODE_ENV === "production",
      sameSite: "lax",
      path: REFRESH_COOKIE_PATH,
      ...(expiresAt ? { expires: expiresAt } : {}),
    };
  }

  private buildSessionHintCookieOptions(expiresAt?: Date): CookieOptions {
    return {
      httpOnly: false,
      secure: this.env.NODE_ENV === "production",
      sameSite: "lax",
      path: SESSION_HINT_COOKIE_PATH,
      ...(expiresAt ? { expires: expiresAt } : {}),
    };
  }

  private setRefreshCookie(response: Response, token: string, expiresAt: Date): void {
    response.cookie(REFRESH_COOKIE_NAME, token, this.buildRefreshCookieOptions(expiresAt));
    response.cookie(SESSION_HINT_COOKIE_NAME, "1", this.buildSessionHintCookieOptions(expiresAt));
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(REFRESH_COOKIE_NAME, this.buildRefreshCookieOptions());
    response.clearCookie(SESSION_HINT_COOKIE_NAME, this.buildSessionHintCookieOptions());
  }

  @Public()
  @Post("signup")
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  async signup(
    @Body(new ZodValidationPipe(SignupRequestSchema)) body: SignupRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    await this.rateLimitService.enforce({
      action: "signup",
      request,
      response,
      normalizedEmail: normalizeEmail(body.email),
    });

    const result = await this.authService.signup(body);
    this.setRefreshCookie(response, result.refreshToken, result.expiresAt);
    return result.body;
  }

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async login(
    @Body(new ZodValidationPipe(LoginRequestSchema)) body: LoginRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    await this.rateLimitService.enforce({
      action: "login",
      request,
      response,
      normalizedEmail: normalizeEmail(body.email),
    });

    const result = await this.authService.login(body);
    this.setRefreshCookie(response, result.refreshToken, result.expiresAt);
    return result.body;
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    this.authService.assertTrustedOrigin(request.headers.origin, request.headers.referer);

    await this.rateLimitService.enforce({
      action: "refresh",
      request,
      response,
    });

    const rawRefreshToken = (request.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];

    try {
      const result = await this.authService.refresh(rawRefreshToken);
      this.setRefreshCookie(response, result.refreshToken, result.expiresAt);
      return result.body;
    } catch (error) {
      this.clearRefreshCookie(response);
      throw error;
    }
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.authService.assertTrustedOrigin(request.headers.origin, request.headers.referer);

    const rawRefreshToken = (request.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];

    await this.authService.logout(rawRefreshToken);
    this.clearRefreshCookie(response);
  }

  @Get("me")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getMe(@CurrentUser() user: AuthUserContext): AuthMeResponse {
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
      },
    };
  }

  @Patch("profile")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async updateProfile(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(UpdateProfileRequestSchema)) body: UpdateProfileRequest,
  ): Promise<UpdateProfileResponse> {
    return this.usersService.updateOwnProfile(user, body);
  }
}
