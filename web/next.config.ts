import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The room's files keep their names between deploys, so they are kept for a day and then checked.
  headers: async () => [{ source: "/world/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }],
  // Stamped at every build (so every deploy) for the footer's "last updated".
  env: { BUILD_TIME: new Date().toISOString() },
};

export default nextConfig;
