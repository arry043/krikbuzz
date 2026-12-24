import { HttpStatus, Inject, Injectable } from "@nestjs/common";

import {
  ERROR_CODES,
  UserPreferencesSchema,
  type UpdateProfileRequest,
  type UpdateProfileResponse,
  type UserPreferences,
} from "@krikbuzz/contracts";
import { updateUserProfile, type Prisma } from "@krikbuzz/database";

import { AppApiException } from "../../common/exceptions/api.exception";
import { toAuthenticatedUser } from "../auth/auth.service";
import { normalizeStoredPreferences } from "../auth/guards/access-token.guard";
import type { AuthUserContext } from "../auth/types/auth.types";
import { DatabaseService } from "../database/database.service";

function assertSafeAvatarUrl(avatar: string | null | undefined): void {
  if (avatar === undefined || avatar === null) {
    return;
  }
  let parsed: URL;
  try {
    parsed = new URL(avatar);
  } catch {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_BODY,
      "Avatar must be a valid HTTP or HTTPS URL.",
    );
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_BODY,
      "Avatar URL must use http or https protocol.",
    );
  }
}

@Injectable()
export class UsersService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async updateOwnProfile(
    currentUser: AuthUserContext,
    input: UpdateProfileRequest,
  ): Promise<UpdateProfileResponse> {
    assertSafeAvatarUrl(input.avatar);

    let mergedPreferences: UserPreferences | undefined;
    if (input.preferences !== undefined) {
      mergedPreferences = UserPreferencesSchema.parse({
        ...currentUser.preferences,
        ...input.preferences,
      });
    }

    const updated = await updateUserProfile(this.db.prisma, currentUser.id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.avatar !== undefined ? { avatar: input.avatar } : {}),
      ...(mergedPreferences !== undefined
        ? { preferences: mergedPreferences as unknown as Prisma.InputJsonValue }
        : {}),
    });

    return {
      user: toAuthenticatedUser(updated),
      preferences: normalizeStoredPreferences(updated.preferences),
    };
  }
}
