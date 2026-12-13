import type { NextConfig } from "next";

import packageJson from "./package.json" with { type: "json" };

/**
 * Identifies this build, so an open tab can tell when a newer deployment is
 * live (see app/api/version/route.ts). Vercel sets the deployment id; the
 * commit or the build time are fallbacks elsewhere. Not a secret.
 */
const BUILD_ID =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  `build-${Date.now()}`;

/** When this build was made, for "Version 1.0.0 · 13 Dec 2026". */
const BUILD_DATE = new Date().toISOString();

const nextConfig: NextConfig = {
  cacheComponents: true,
  env: {
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
    // The version students see (package.json), and the build date.
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_BUILD_DATE: BUILD_DATE,
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
