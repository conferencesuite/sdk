import { defineConfig } from "tsdown";

// One output file per source file, so deep imports like "@conferencesuite/react/registration/types" work.
export default defineConfig({
  entry: ["src/**/*.{ts,tsx}", "!src/**/__tests__/**", "!src/**/*.test.*"],
  format: ["esm"],
  unbundle: true,
  fixedExtension: false,
  dts: true,
  publint: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
});
