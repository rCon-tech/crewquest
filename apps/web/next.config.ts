import type { NextConfig } from 'next';

const config: NextConfig = {
  // The workspace packages ship TypeScript source.
  transpilePackages: ['@crewquest/engine', '@crewquest/pack-schema', '@crewquest/db'],
};

export default config;
