import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Bilder werden als normale <img> eingebunden. Ohne remotePatterns nimmt der
  // Bild-Optimierer (/_next/image) keine fremden Quellen an.
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;
