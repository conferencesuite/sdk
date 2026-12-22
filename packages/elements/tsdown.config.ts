import { defineConfig } from "tsdown";

// One file per element, so a page can import only the one it uses. `@conferencesuite/core` and lit stay external.
export default defineConfig({
  entry: ["src/**/*.ts", "!src/**/__tests__/**", "!src/**/*.test.*"],
  format: ["esm"],
  unbundle: true,
  fixedExtension: false,
  dts: true,
  publint: false, // runs after the CDN files exist (see the build script)
  clean: true,
  sourcemap: true,
  target: "es2022",
});
