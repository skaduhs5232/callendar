import type { NextConfig } from "next";

/**
 * Versão do build: muda a cada deploy. Entra no service worker (/sw.js), então o
 * navegador detecta a diferença de bytes e instala a nova versão sozinho.
 */
const APP_VERSION =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.APP_VERSION ||
  `local-${Date.now().toString(36)}`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  env: { NEXT_PUBLIC_APP_VERSION: APP_VERSION },
  partialPrefetching: true,
  serverExternalPackages: ["firebase-admin"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
