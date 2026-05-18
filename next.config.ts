import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["bullmq", "ioredis"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
