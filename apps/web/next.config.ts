import type { NextConfig } from 'next';
import { apiRewrites } from './src/lib/api-proxy';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@tixcraft/contracts'],
  async rewrites() {
    return apiRewrites(process.env.API_PROXY_TARGET);
  },
};

export default nextConfig;
