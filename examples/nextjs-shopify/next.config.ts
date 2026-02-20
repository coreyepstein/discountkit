import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@discountkit/core",
    "@discountkit/shopify",
    "@discountkit/react",
    "@discountkit/ui",
  ],
};

export default nextConfig;
