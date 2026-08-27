import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    'localhost',
    '127.0.0.1',
    'hrzplsl7-3000.brs.devtunnels.ms',
    'hrzplsl7-8000.brs.devtunnels.ms',
  ],
};

export default nextConfig;