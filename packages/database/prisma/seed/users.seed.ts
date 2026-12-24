import type { Prisma } from "@prisma/client";
import { hashPassword } from "../../src/utilities/password";
import { normalizeEmail } from "../../src/repositories/users.repository";

export interface SeedDevFanDef {
  id: string;
  email: string;
  name: string;
  password: string;
}

/**
 * Isolated low-privilege development/evaluator sandbox fan accounts.
 * Never seeded in NODE_ENV=production.
 * Never given administrator privileges.
 */
export const DEV_FAN_ACCOUNTS: readonly SeedDevFanDef[] = [
  {
    id: "40000000-0000-4000-8000-000000000001",
    email: "fan01@krikbuzz.test",
    name: "Aarav Sharma",
    password: "KrikbuzzFan01!Demo",
  },
  {
    id: "40000000-0000-4000-8000-000000000002",
    email: "fan02@krikbuzz.test",
    name: "Meera Nair",
    password: "KrikbuzzFan02!Demo",
  },
  {
    id: "40000000-0000-4000-8000-000000000003",
    email: "fan03@krikbuzz.test",
    name: "Rohan Verma",
    password: "KrikbuzzFan03!Demo",
  },
] as const;

export async function seedDevFans(tx: Prisma.TransactionClient): Promise<number> {
  if (process.env.NODE_ENV === "production") {
    return 0;
  }

  let created = 0;
  for (const fan of DEV_FAN_ACCOUNTS) {
    const email = normalizeEmail(fan.email);
    const existing = await tx.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      // Preserve existing user password, name, and state.
      continue;
    }

    const passwordHash = await hashPassword(fan.password);
    await tx.user.create({
      data: {
        id: fan.id,
        email,
        name: fan.name,
        password_hash: passwordHash,
        role: "fan",
        avatar: null,
      },
    });
    created++;
  }

  return created;
}
