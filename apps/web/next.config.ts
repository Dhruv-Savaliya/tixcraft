import type { NextConfig } from 'next';
import { apiRewrites } from './src/lib/api-proxy';
import { securityHeaderRules } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  transpilePackages: ['@tixcraft/contracts'],
  async headers() {
    return securityHeaderRules();
  },
  async rewrites() {
    return apiRewrites(process.env.API_PROXY_TARGET);
  },
};

export default nextConfig;
