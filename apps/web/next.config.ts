import type { NextConfig } from "next";
import path from "node:path";

const apiInternalOrigin = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@krikbuzz/contracts", "@krikbuzz/ui"],
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    // Only used in host dev (npm run dev) when Nginx proxy isn't sitting in front.
    // In production/Docker mode behind Nginx, Nginx handles /api/* and /ws directly.
    if (process.env.NODE_ENV !== "production" || process.env.ENABLE_NEXT_API_REWRITE === "true") {
      return [
        {
          source: "/api/:path*",
          destination: `${apiInternalOrigin}/api/:path*`,
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
