import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';
import { z } from 'zod';

const rootEnv = join(import.meta.dirname, '..', '..', '.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const isProd = process.env.NODE_ENV === 'production';

const Env = z.object({
  API_INTERNAL_URL: isProd ? z.url() : z.url().default('http://localhost:4000'),
  NEXT_PUBLIC_WS_URL: isProd
    ? z.string().regex(/^wss?:\/\//)
    : z.string().default('ws://localhost:4000'),
});
const env = Env.parse(process.env);

// The Content-Security-Policy is set per request with a script nonce in src/proxy.ts.

const config: NextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  // For the image (infra/deploy/Dockerfile): only the files the server loads. `next start` cannot run it.
  output: process.env.NEXT_STANDALONE ? 'standalone' : undefined,
  outputFileTracingRoot: join(import.meta.dirname, '..', '..'),
  transpilePackages: ['@ipp/contracts'],
  env: { NEXT_PUBLIC_WS_URL: env.NEXT_PUBLIC_WS_URL },
  poweredByHeader: false,
  devIndicators: false,
  async redirects() {
    return [
      { source: '/software', destination: '/software/interviews', permanent: false },
      { source: '/quant', destination: '/quant/interviews', permanent: false },
      {
        source: '/software/practice/problems',
        destination: '/software/practice?view=problems',
        permanent: false,
      },
      { source: '/interviews', destination: '/dashboard', permanent: false },
      { source: '/pads', destination: '/dashboard', permanent: false },
      { source: '/settings', destination: '/settings/account', permanent: false },
      { source: '/login', destination: '/sign-in', permanent: false },
      { source: '/quant/drill', destination: '/quant/practice/drill', permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${env.API_INTERNAL_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
        ],
      },
    ];
  },
};

export default config;
