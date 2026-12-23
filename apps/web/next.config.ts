import type { NextConfig } from "next";
import path from "node:path";

const apiInternalOrigin = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@krikbuzz/contracts", "@krikbuzz/ui"],
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  experimental: {
    // Next 15.5 enables SegmentViewNode dev wrappers by default, which shifts React 19 useId()
    // paths across Suspense/loading boundaries in dev mode. Keep SSR and CSR fiber paths identical.
    devtoolSegmentExplorer: false,
  },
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
