import { loadEnv, runCommand } from "../utilities/lib.mjs";

const action = process.argv[2] ?? "status";
const env = loadEnv();
const dbUrl =
  process.env.DATABASE_URL ||
  env.DATABASE_URL ||
  "postgresql://krikbuzz:placeholder@127.0.0.1:5432/krikbuzz_live?schema=public";

const childEnv = {
  ...process.env,
  ...env,
  DATABASE_URL: process.env.DATABASE_URL || env.DATABASE_URL || dbUrl,
};

function runPrisma(args) {
  const res = runCommand("pnpm", ["--dir", "packages/database", "exec", "prisma", ...args], {
    stdio: "inherit",
    env: childEnv,
  });
  process.exit(res.status ?? 0);
}

async function runCheck() {
  const { createPrismaClient, pingPrismaDatabase } =
    await import("../../packages/database/dist/index.js");
  const prisma = createPrismaClient({ connectionString: childEnv.DATABASE_URL });
  try {
    const ping = await pingPrismaDatabase(prisma, 3000);
    if (!ping.ok) {
      console.error("db:check FAIL — PostgreSQL unreachable");
      process.exit(1);
    }
    const tableCountRows = await prisma.$queryRaw`
      SELECT COUNT(*)::int AS count
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `;
    const count = tableCountRows[0]?.count ?? 0;
    console.log(
      `db:check PASS — PostgreSQL reachable (${ping.latencyMs}ms), public tables=${count}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

async function runVerify() {
  const { createPrismaClient } = await import("../../packages/database/dist/index.js");
  const prisma = createPrismaClient({ connectionString: childEnv.DATABASE_URL });
  try {
    const [teams, players, match, cycle, state, innings, over] = await Promise.all([
      prisma.team.count(),
      prisma.player.count(),
      prisma.match.findUnique({ where: { id: "demo" } }),
      prisma.matchCycle.findFirst({ where: { match_id: "demo", end_seq: null } }),
      prisma.matchState.findUnique({ where: { match_id: "demo" } }),
      prisma.innings.count(),
      prisma.over.findFirst({ where: { status: "open" } }),
    ]);

    const ok =
      teams === 2 &&
      players === 22 &&
      Boolean(match) &&
      Boolean(cycle) &&
      Boolean(state) &&
      innings >= 1 &&
      Boolean(over);

    console.log(
      JSON.stringify(
        {
          ok,
          teams,
          players,
          demoMatch: Boolean(match),
          activeCycleNo: cycle?.cycle_no ?? null,
          lastSeq: state ? Number(state.last_seq) : null,
          inningsCount: innings,
          openOver: over ? { innings: over.innings, overNo: over.over_no } : null,
        },
        null,
        2,
      ),
    );
    if (!ok) process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

async function runConstraints() {
  const { createPrismaClient } = await import("../../packages/database/dist/index.js");
  const prisma = createPrismaClient({ connectionString: childEnv.DATABASE_URL });
  try {
    const [checks, fks, indexes, triggers] = await Promise.all([
      prisma.$queryRaw`
        SELECT conname, conrelid::regclass::text AS table_name
        FROM pg_constraint
        WHERE contype = 'c' AND connamespace = 'public'::regnamespace
        ORDER BY table_name, conname
      `,
      prisma.$queryRaw`
        SELECT conname, conrelid::regclass::text AS table_name
        FROM pg_constraint
        WHERE contype = 'f' AND connamespace = 'public'::regnamespace
        ORDER BY table_name, conname
      `,
      prisma.$queryRaw`
        SELECT indexname, tablename
        FROM pg_indexes
        WHERE schemaname = 'public'
        ORDER BY tablename, indexname
      `,
      prisma.$queryRaw`
        SELECT tgname, tgrelid::regclass::text AS table_name
        FROM pg_trigger
        WHERE NOT tgisinternal AND tgrelid::regclass::text = 'balls'
        ORDER BY tgname
      `,
    ]);

    console.log(
      `db:constraints — checks=${checks.length}, foreign_keys=${fks.length}, indexes=${indexes.length}, ball_triggers=${triggers.length}`,
    );
    if (checks.length < 13 || triggers.length < 1) {
      console.error(
        "db:constraints FAIL — expected supplemental checks and immutable_balls trigger",
      );
      process.exit(1);
    }
    console.log("db:constraints PASS");
  } finally {
    await prisma.$disconnect();
  }
}

switch (action) {
  case "generate":
    runPrisma(["generate"]);
    break;
  case "validate":
    runPrisma(["validate"]);
    break;
  case "migrate":
    runPrisma(["migrate", "dev"]);
    break;
  case "deploy":
    runPrisma(["migrate", "deploy"]);
    break;
  case "status":
    runPrisma(["migrate", "status"]);
    break;
  case "studio":
    runPrisma(["studio"]);
    break;
  case "seed": {
    const res = runCommand("pnpm", ["exec", "tsx", "packages/database/prisma/seed/index.ts"], {
      stdio: "inherit",
      env: childEnv,
    });
    process.exit(res.status ?? 0);
    break;
  }
  case "check":
    await runCheck();
    break;
  case "verify":
    await runVerify();
    break;
  case "constraints":
    await runConstraints();
    break;
  default:
    console.error(`Unknown db-cli action: ${action}`);
    process.exit(1);
}
