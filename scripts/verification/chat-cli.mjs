const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";
const sub = process.argv[2] || "history";

async function main() {
  if (sub === "history") {
    const res = await fetch(`${BASE_URL}/api/matches/demo/chat?limit=20`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  throw new Error(`Unknown chat-cli subcommand: ${sub}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
