import type { NextConfig } from "next";

const nextConfig: NextConfig = { output: "export", transpilePackages: ["@cr-gov/api-client"] };

export default nextConfig;
