import type { NextConfig } from "next";

// Static export for GitHub Pages (https://eldruzo.github.io/khisan-pos-app/).
// NEXT_PUBLIC_BASE_PATH is set by the CI workflow only; local dev/build stays at "/".
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
