import type { NextConfig } from "next";

/**
 * Identifies this build, so an open tab can tell when a newer deployment is
 * live (see app/api/version/route.ts). Vercel sets the deployment id; the
 * commit or the build time are fallbacks elsewhere. Not a secret.
 */
const BUILD_ID =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  `build-${Date.now()}`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  env: {
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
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
