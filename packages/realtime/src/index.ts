export function getMatchEventsChannel(env: string, matchId: string): string {
  const normalizedEnv = env.trim().toLowerCase() || "development";
  return `krikbuzz:${normalizedEnv}:match:${matchId}:events`;
}
