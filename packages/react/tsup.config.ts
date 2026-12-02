import { defineConfig } from "tsup";

// One output file per source file, so deep imports like "@conferencesuite/react/registration/types" work.
export default defineConfig({
  entry: ["src/**/*.{ts,tsx}", "!src/**/__tests__/**", "!src/**/*.test.*"],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022", banner: { js: '"use client";' },
});
