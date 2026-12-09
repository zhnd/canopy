import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
/** Where `pnpm dev` proxies /api to (`CANOPY_API` in .env.development): the Rust server dekit.yaml runs. */
const api = process.env.CANOPY_API ?? "http://127.0.0.1:7979";

const config: NextConfig = {
  reactStrictMode: true,
  // automatic memoization: a parent re-render skips children whose props did not change
  reactCompiler: true,
  images: { unoptimized: true },
  // `next dev` appends its own rules to AGENTS.md; web/AGENTS.md points to the bundled docs instead
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Production: plain static files in ./out, embedded into the Rust binary.
  // Development: Next dev server, /api proxied to the Rust server.
  ...(isDev
    ? {
        // the page is opened at 127.0.0.1, which Next treats as another origin for hot reload
        allowedDevOrigins: ["127.0.0.1"],
        async rewrites() {
          return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
        },
      }
    : { output: "export" as const }),
};

export default config;
