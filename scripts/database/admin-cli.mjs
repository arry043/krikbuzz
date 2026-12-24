import readline from "node:readline/promises";
import { loadEnv } from "../utilities/lib.mjs";

const action = process.argv[2] ?? "list";
const env = loadEnv();
const connectionString = process.env.DATABASE_URL || env.DATABASE_URL;

if (!connectionString) {
  console.error("ERROR: DATABASE_URL is required.");
  process.exit(1);
}

// Reject visible password CLI flags
if (process.argv.some((arg) => arg.startsWith("--password"))) {
  console.error(
    "REFUSED: Do not pass passwords via CLI arguments. Use hidden prompt or ADMIN_PASSWORD env.",
  );
  process.exit(1);
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function promptHidden(label) {
  if (!process.stdin.isTTY) {
    throw new Error("Hidden password prompt requires an interactive TTY or ADMIN_PASSWORD env.");
  }

  return new Promise((resolve) => {
    process.stdout.write(label);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const onData = (ch) => {
      if (ch === "\n" || ch === "\r" || ch === "\u0004") {
        stdin.setRawMode(Boolean(wasRaw));
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        stdin.setRawMode(Boolean(wasRaw));
        process.stdout.write("\n");
        process.exit(1);
      } else if (ch === "\u007f" || ch === "\b") {
        if (value.length > 0) {
          value = value.slice(0, -1);
        }
      } else {
        value += ch;
      }
    };

    stdin.on("data", onData);
  });
}

async function handleCreate() {
  const {
    createAdminAuditLog,
    createPrismaClient,
    createUser,
    findUserByEmail,
    hashPassword,
    normalizeEmail,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
  } = await import("../../packages/database/dist/index.js");

  let email = getArgValue("--email") || process.env.ADMIN_EMAIL;
  let name = getArgValue("--name") || process.env.ADMIN_NAME;
  let password = process.env.ADMIN_PASSWORD;

  const rl = process.stdin.isTTY
    ? readline.createInterface({ input: process.stdin, output: process.stdout })
    : null;

  try {
    if (!email && rl) {
      email = await rl.question("Administrator email: ");
    }
    if (!name && rl) {
      name = await rl.question("Administrator display name: ");
    }
  } finally {
    rl?.close();
  }

  if (!password) {
    password = await promptHidden("Administrator password (hidden): ");
  }

  if (!email || !email.includes("@")) {
    console.error("ERROR: Valid administrator email is required.");
    process.exit(1);
  }
  const trimmedName = (name ?? "").trim();
  if (trimmedName.length < 1 || trimmedName.length > 50) {
    console.error("ERROR: Administrator display name must be 1 to 50 characters.");
    process.exit(1);
  }
  if (!password || password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    console.error(
      `ERROR: Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`,
    );
    process.exit(1);
  }

  const normalizedEmail = normalizeEmail(email);
  const prisma = createPrismaClient({ connectionString });

  try {
    const existing = await findUserByEmail(prisma, normalizedEmail);
    if (existing) {
      console.error(
        `REFUSED: An account with email '${normalizedEmail}' already exists (role=${existing.role}). Will not duplicate or silently promote.`,
      );
      process.exit(1);
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.$transaction(async (tx) => {
      const admin = await createUser(tx, {
        email: normalizedEmail,
        passwordHash,
        name: trimmedName,
        role: "admin",
      });
      await createAdminAuditLog(tx, {
        actorId: admin.id,
        action: "admin.provisioned",
        target: admin.id,
        requestId: "cli-admin-create",
        detail: { method: "admin:create", email: admin.email },
      });
      return admin;
    });

    console.log(
      `Administrator created: id=${created.id}, email=${created.email}, role=${created.role}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

async function handleList() {
  const { createPrismaClient, listAdmins } = await import("../../packages/database/dist/index.js");
  const prisma = createPrismaClient({ connectionString });
  try {
    const admins = await listAdmins(prisma);
    console.log(JSON.stringify({ count: admins.length, admins }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

if (action === "create") {
  await handleCreate();
} else if (action === "list") {
  await handleList();
} else {
  console.error(`Unknown admin-cli action: ${action}`);
  process.exit(1);
}
