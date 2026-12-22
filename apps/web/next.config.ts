import type { NextConfig } from 'next';

const config: NextConfig = {
  // The workspace packages ship TypeScript source.
  transpilePackages: ['@crewquest/engine', '@crewquest/pack-schema', '@crewquest/db'],
  // Photos are shrunk in the browser first. Vercel itself refuses anything over 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};

export default config;
