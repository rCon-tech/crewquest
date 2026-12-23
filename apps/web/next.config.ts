import type { NextConfig } from 'next';

const config: NextConfig = {
  // The workspace packages ship TypeScript source.
  transpilePackages: ['@crewquest/engine', '@crewquest/pack-schema', '@crewquest/db'],
  // Cutting people out of photos runs a model (src/lib/cutout.ts). Both are found while running, so
  // the build has to be told to bring them, and to leave behind the builds for other systems.
  serverExternalPackages: ['onnxruntime-node'],
  outputFileTracingIncludes: {
    // A star, because the brackets in [gameId] would mean something else here.
    '/studio/games/*': [
      './models/person.onnx',
      '../../node_modules/.pnpm/onnxruntime-node@*/node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*',
    ],
  },
  outputFileTracingExcludes: {
    '*': [
      '**/onnxruntime-node/bin/napi-v6/darwin/**',
      '**/onnxruntime-node/bin/napi-v6/win32/**',
      '**/onnxruntime-node/bin/napi-v6/linux/arm64/**',
    ],
  },
  // Photos are shrunk in the browser first. Vercel itself refuses anything over 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};

export default config;
