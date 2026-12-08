import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
/** Where `pnpm dev` proxies /api to (the Rust server). */
const api = process.env.CANOPY_API ?? "http://127.0.0.1:7878";

const config: NextConfig = {
  reactStrictMode: true,
  // automatic memoization: a parent re-render skips children whose props did not change
  reactCompiler: true,
  images: { unoptimized: true },
  // Production: plain static files in ./out, embedded into the Rust binary.
  // Development: Next dev server, /api proxied to the Rust server.
  ...(isDev
    ? {
        async rewrites() {
          return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
        },
      }
    : { output: "export" as const }),
};

export default config;
