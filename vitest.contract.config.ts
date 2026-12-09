import { defineConfig } from "vitest/config";

// The contract test calls a running suite over the network, so it is not part of `yarn test`.
export default defineConfig({ test: { include: ["contract/**/*.test.ts"], testTimeout: 30_000 } });
