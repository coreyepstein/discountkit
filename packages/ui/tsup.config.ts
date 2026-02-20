import { defineConfig } from "tsup";
import { copyFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: {
    compilerOptions: {
      composite: false,
    },
  },
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  external: ["@discountkit/core", "@discountkit/react", "react", "react-dom"],
  onSuccess: async () => {
    // Copy CSS to dist so it can be imported as @discountkit/ui/styles.css
    copyFileSync(
      resolve(__dirname, "src/styles.css"),
      resolve(__dirname, "dist/styles.css"),
    );
  },
});
