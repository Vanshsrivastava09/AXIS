import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  output: "standalone",
  allowedDevOrigins: ["http://127.0.0.1:3000"],
};

export default nextConfig;
