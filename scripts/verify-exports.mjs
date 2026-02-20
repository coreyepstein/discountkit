#!/usr/bin/env node

/**
 * Verify that all packages have valid ESM and CJS exports after build.
 * Run after `pnpm build` to ensure dual-format packaging is correct.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const packages = [
  "core",
  "shopify",
  "bigcommerce",
  "woocommerce",
  "magento",
  "react",
  "ui",
];

let hasErrors = false;

for (const pkg of packages) {
  const pkgDir = join(root, "packages", pkg);
  const pkgJson = JSON.parse(
    readFileSync(join(pkgDir, "package.json"), "utf-8"),
  );
  const name = pkgJson.name;

  console.log(`\nVerifying ${name}...`);

  // Check dist files exist
  const esmPath = join(pkgDir, "dist", "index.js");
  const cjsPath = join(pkgDir, "dist", "index.cjs");
  const dtsPath = join(pkgDir, "dist", "index.d.ts");
  const dtsCtsPath = join(pkgDir, "dist", "index.d.cts");

  const checks = [
    { path: esmPath, label: "ESM bundle" },
    { path: cjsPath, label: "CJS bundle" },
    { path: dtsPath, label: "ESM types" },
    { path: dtsCtsPath, label: "CJS types" },
  ];

  for (const check of checks) {
    if (existsSync(check.path)) {
      const stat = readFileSync(check.path);
      console.log(`  ✓ ${check.label} (${(stat.length / 1024).toFixed(1)} KB)`);
    } else {
      console.error(`  ✗ ${check.label} missing: ${check.path}`);
      hasErrors = true;
    }
  }

  // Check package.json exports field
  if (!pkgJson.exports) {
    console.error(`  ✗ Missing "exports" field`);
    hasErrors = true;
  } else {
    const mainExport = pkgJson.exports["."];
    if (!mainExport) {
      console.error(`  ✗ Missing "." export`);
      hasErrors = true;
    } else {
      if (!mainExport.import?.types) {
        console.error(`  ✗ Missing import types condition`);
        hasErrors = true;
      }
      if (!mainExport.import?.default) {
        console.error(`  ✗ Missing import default condition`);
        hasErrors = true;
      }
      if (!mainExport.require?.types) {
        console.error(`  ✗ Missing require types condition`);
        hasErrors = true;
      }
      if (!mainExport.require?.default) {
        console.error(`  ✗ Missing require default condition`);
        hasErrors = true;
      }
      console.log(`  ✓ Exports field has import + require conditions`);
    }
  }

  // Check required fields
  const requiredFields = ["main", "module", "types", "files"];
  for (const field of requiredFields) {
    if (pkgJson[field]) {
      console.log(`  ✓ "${field}" field present`);
    } else {
      console.error(`  ✗ Missing "${field}" field`);
      hasErrors = true;
    }
  }

  // Check type: module
  if (pkgJson.type === "module") {
    console.log(`  ✓ type: module`);
  } else {
    console.error(`  ✗ Missing type: module`);
    hasErrors = true;
  }
}

// Check UI CSS export
const uiPkgJson = JSON.parse(
  readFileSync(join(root, "packages", "ui", "package.json"), "utf-8"),
);
const cssExport = uiPkgJson.exports?.["./styles.css"];
if (cssExport) {
  console.log(`\n  ✓ @discountkit/ui has CSS export: ${cssExport}`);
  if (existsSync(join(root, "packages", "ui", "dist", "styles.css"))) {
    console.log(`  ✓ CSS file exists`);
  } else {
    console.error(`  ✗ CSS file missing`);
    hasErrors = true;
  }
} else {
  console.error(`\n  ✗ @discountkit/ui missing ./styles.css export`);
  hasErrors = true;
}

console.log("");

if (hasErrors) {
  console.error("Export verification failed!");
  process.exit(1);
} else {
  console.log("All package exports verified successfully.");
}
