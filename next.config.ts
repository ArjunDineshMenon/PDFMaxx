import type { NextConfig } from 'next';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { version: string };
const appVersion = (process.env.APP_VERSION || pkg.version || '2.0.0').replace(/^v/i, '');

const isGhPages = process.env.GITHUB_PAGES === 'true';
const isCapacitorApp = process.env.CAPACITOR_APP === 'true';
const basePath = isGhPages ? '/PDFMaxx' : '';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  basePath,
  assetPrefix: isGhPages ? '/PDFMaxx/' : undefined,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_WEBSITE_ONLY: isGhPages ? 'true' : 'false',
    NEXT_PUBLIC_CAPACITOR_APP: isCapacitorApp ? 'true' : 'false',
    NEXT_PUBLIC_APP_VERSION: appVersion,
  },
  turbopack: {
    resolveAlias: {
      fs: { browser: './src/lib/empty-module.ts' },
      path: { browser: './src/lib/empty-module.ts' },
      canvas: { browser: './src/lib/empty-module.ts' },
    },
  },
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      canvas: false,
    };
    return config;
  },
};

export default nextConfig;
