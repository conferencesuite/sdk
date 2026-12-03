import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@conferencesuite\/(core|react|ui|next)\/(.*)$/, replacement: path.resolve(__dirname, "packages/$1/src/$2") },
    ],
  },
  test: { include: ["packages/*/src/**/*.test.{ts,tsx}"] },
});
