import type { PrismaClient, User } from "@prisma/client";
import type { DbClient } from "../transactions";

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  family: string;
  expiresAt: Date;
}

export type RotateSessionResult =
  | {
      status: "rotated";
      sessionId: string;
      family: string;
      user: User;
    }
  | {
      status: "reused";
      family: string;
    }
  | {
      status: "invalid";
    };

export async function createSession(db: DbClient, input: CreateSessionInput) {
  return db.session.create({
    data: {
      user_id: input.userId,
      token_hash: input.tokenHash,
      family: input.family,
      expires_at: input.expiresAt,
    },
  });
}

export async function findSessionById(db: DbClient, sessionId: string) {
  return db.session.findUnique({
    where: { id: sessionId },
    include: { ref_user_id: true },
  });
}

export async function findSessionByTokenHash(db: DbClient, tokenHash: string) {
  return db.session.findUnique({
    where: { token_hash: tokenHash },
    include: { ref_user_id: true },
  });
}

export async function revokeSessionById(db: DbClient, sessionId: string, revokedAt = new Date()) {
  return db.session.updateMany({
    where: { id: sessionId, revoked_at: null },
    data: { revoked_at: revokedAt },
  });
}

export async function revokeSessionFamily(db: DbClient, family: string, revokedAt = new Date()) {
  return db.session.updateMany({
    where: { family, revoked_at: null },
    data: { revoked_at: revokedAt },
  });
}

export async function revokeSessionByTokenHash(
  db: DbClient,
  tokenHash: string,
  revokedAt = new Date(),
) {
  const existing = await db.session.findUnique({
    where: { token_hash: tokenHash },
    select: { id: true, family: true },
  });
  if (!existing) {
    return { revokedCount: 0, family: null };
  }
  const result = await revokeSessionFamily(db, existing.family, revokedAt);
  return { revokedCount: result.count, family: existing.family };
}

/**
 * Atomically consumes a valid refresh token and issues a successor in the same family.
 * If an already-revoked token is presented (reuse / concurrent race loser), revokes the
 * entire token family and commits that revocation without throwing.
 */
export async function consumeAndRotateSession(
  prisma: PrismaClient,
  params: {
    tokenHash: string;
    newTokenHash: string;
    newExpiresAt: Date;
    now?: Date;
  },
): Promise<RotateSessionResult> {
  const now = params.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.session.updateMany({
      where: {
        token_hash: params.tokenHash,
        revoked_at: null,
        expires_at: { gt: now },
      },
      data: {
        revoked_at: now,
      },
    });

    if (claimed.count === 1) {
      const consumed = await tx.session.findUnique({
        where: { token_hash: params.tokenHash },
        include: { ref_user_id: true },
      });
      if (!consumed) {
        return { status: "invalid" };
      }

      const nextSession = await tx.session.create({
        data: {
          user_id: consumed.user_id,
          token_hash: params.newTokenHash,
          family: consumed.family,
          expires_at: params.newExpiresAt,
        },
      });

      return {
        status: "rotated",
        sessionId: nextSession.id,
        family: nextSession.family,
        user: consumed.ref_user_id,
      };
    }

    const existing = await tx.session.findUnique({
      where: { token_hash: params.tokenHash },
      select: { id: true, family: true, revoked_at: true, expires_at: true },
    });

    if (!existing) {
      return { status: "invalid" };
    }

    if (existing.revoked_at !== null) {
      // Consumed-token reuse detected: revoke the entire family and commit.
      await tx.session.updateMany({
        where: { family: existing.family, revoked_at: null },
        data: { revoked_at: now },
      });
      return { status: "reused", family: existing.family };
    }

    // Expired session
    return { status: "invalid" };
  });
}
