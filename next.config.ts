import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['tesseract.js', 'pdfjs-dist', 'canvas'],
  
  turbopack: {},
  
  webpack: (config) => {
    // Alias for pdfjs-dist worker
    config.resolve.alias.canvas = false;
    return config;
  },
};

export default nextConfig;