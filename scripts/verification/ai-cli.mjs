const sub = process.argv[2] || "status";

async function main() {
  const { AI_PACKAGE_STATUS, GeminiProvider, GroqProvider } =
    await import("../../packages/ai/dist/index.js");
  if (sub === "status") {
    const gemini = new GeminiProvider();
    const groq = new GroqProvider();
    console.log(
      JSON.stringify(
        {
          ...AI_PACKAGE_STATUS,
          geminiConfigured: gemini.isConfigured(),
          groqConfigured: groq.isConfigured(),
        },
        null,
        2,
      ),
    );
    return;
  }

  if (sub === "moderate") {
    const text = process.argv.slice(3).join(" ") || "What a six!";
    const { ModerationService } = await import("../../packages/ai/dist/index.js");
    const svc = new ModerationService({ allowLocalRulesFallback: true });
    const decision = await svc.moderateMessage(text);
    console.log(JSON.stringify(decision, null, 2));
    return;
  }

  throw new Error(`Unknown ai-cli subcommand: ${sub}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
