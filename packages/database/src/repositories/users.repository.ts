import { Prisma } from "@prisma/client";
import type { DbClient } from "../transactions";

export type UserRoleValue = "fan" | "admin";

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  name: string;
  role?: UserRoleValue;
  avatar?: string | null;
  preferences?: Prisma.InputJsonValue;
}

export interface UpdateUserProfileInput {
  name?: string;
  avatar?: string | null;
  preferences?: Prisma.InputJsonValue;
}

export interface CreateAdminAuditLogInput {
  actorId: string;
  action: string;
  target: string;
  requestId: string;
  detail?: Prisma.InputJsonValue;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function findUserById(db: DbClient, id: string) {
  return db.user.findUnique({
    where: { id },
  });
}

export async function findUserByEmail(db: DbClient, email: string) {
  return db.user.findUnique({
    where: { email: normalizeEmail(email) },
  });
}

export async function createUser(db: DbClient, input: CreateUserInput) {
  return db.user.create({
    data: {
      email: normalizeEmail(input.email),
      password_hash: input.passwordHash,
      name: input.name.trim(),
      role: input.role ?? "fan",
      avatar: input.avatar ?? null,
      ...(input.preferences !== undefined ? { preferences: input.preferences } : {}),
    },
  });
}

export async function updateUserProfile(
  db: DbClient,
  userId: string,
  input: UpdateUserProfileInput,
) {
  return db.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.avatar !== undefined ? { avatar: input.avatar } : {}),
      ...(input.preferences !== undefined ? { preferences: input.preferences } : {}),
    },
  });
}

export async function updateUserPasswordHash(db: DbClient, userId: string, passwordHash: string) {
  return db.user.update({
    where: { id: userId },
    data: { password_hash: passwordHash },
    select: { id: true },
  });
}

export async function listAdmins(db: DbClient) {
  return db.user.findMany({
    where: { role: "admin" },
    orderBy: { created_at: "asc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      created_at: true,
    },
  });
}

export async function createAdminAuditLog(db: DbClient, input: CreateAdminAuditLogInput) {
  return db.adminAuditLog.create({
    data: {
      actor_id: input.actorId,
      action: input.action,
      target: input.target,
      request_id: input.requestId,
      ...(input.detail !== undefined ? { detail: input.detail } : {}),
    },
  });
}
