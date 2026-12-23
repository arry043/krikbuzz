import { z } from "zod";
import {
  DisplayNameSchema,
  EmailSchema,
  PasswordSchema,
  UserIdSchema,
  UserRoleSchema,
} from "../common/primitives";

export const UserPreferencesSchema = z
  .object({
    language: z.enum(["en", "hi"]).default("en"),
    reducedMotion: z.boolean().default(false),
    dataSaver: z.boolean().default(false),
    liveAnnouncements: z.boolean().default(true),
    keyboardShortcuts: z.boolean().default(true),
    voicePlayback: z.boolean().default(false),
  })
  .strict();
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

/**
 * Public fan representation (never exposes email, hashes, or refresh tokens).
 */
export const PublicFanSchema = z
  .object({
    id: UserIdSchema,
    name: z.string().min(1).max(50),
    avatar: z.string().url().nullable(),
  })
  .strict();
export type PublicFan = z.infer<typeof PublicFanSchema>;

/**
 * Authenticated user representation returned on signup/login/refresh/me.
 */
export const AuthenticatedUserSchema = z
  .object({
    id: UserIdSchema,
    email: z.string().email(),
    name: z.string().min(1).max(50),
    role: UserRoleSchema,
    avatar: z.string().url().nullable(),
  })
  .strict();
export type AuthenticatedUser = z.infer<typeof AuthenticatedUserSchema>;

/**
 * POST /api/auth/signup — strictly rejects role injection or unknown fields.
 */
export const SignupRequestSchema = z
  .object({
    email: EmailSchema,
    password: PasswordSchema,
    name: DisplayNameSchema,
  })
  .strict();
export type SignupRequest = z.infer<typeof SignupRequestSchema>;

/**
 * POST /api/auth/login — password is NEVER trimmed.
 */
export const LoginRequestSchema = z
  .object({
    email: EmailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const AuthSessionResponseSchema = z
  .object({
    token: z.string().min(1),
    user: AuthenticatedUserSchema,
  })
  .strict();
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const AuthMeResponseSchema = z
  .object({
    user: AuthenticatedUserSchema,
  })
  .strict();
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;

/**
 * PATCH /api/auth/profile — rejects role updates and unknown fields.
 */
export const UpdateProfileRequestSchema = z
  .object({
    name: DisplayNameSchema.optional(),
    avatar: z.string().url().max(512).nullable().optional(),
    preferences: UserPreferencesSchema.partial().optional(),
  })
  .strict()
  .refine(
    (v) => v.name !== undefined || v.avatar !== undefined || v.preferences !== undefined,
    "At least one profile field must be provided",
  );
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const UpdateProfileResponseSchema = z
  .object({
    user: AuthenticatedUserSchema,
    preferences: UserPreferencesSchema,
  })
  .strict();
export type UpdateProfileResponse = z.infer<typeof UpdateProfileResponseSchema>;
