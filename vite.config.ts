import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

export default defineConfig({
  base: "./",
  plugins: [{ name: "opencc-notices", generateBundle() {
    this.emitFile({ type: "asset", fileName: "OPENCC-NOTICES.md",
      source: readFileSync(new URL("./node_modules/opencc-js/THIRD_PARTY_LICENSES.md", import.meta.url), "utf8") });
  } }],
  build: { license: { fileName: "THIRD-PARTY-LICENSES.md" } },
  esbuild: { legalComments: "eof" },
  server: {
    watch: {
      // Generated desktop bundles and logs must not trigger recursive rescans.
      ignored: ["**/release/**", "**/logs/**", "**/*.log"]
    }
  }
});
