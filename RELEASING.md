# Releasing DiscountKit

This project uses [Changesets](https://github.com/changesets/changesets) for version management and npm publishing.

## Overview

1. Contributors add changesets describing their changes
2. The Release workflow creates a "Version Packages" PR that batches pending changesets
3. Merging that PR triggers publishing to npm with provenance

## Day-to-Day: Adding a Changeset

After making changes, run:

```bash
pnpm changeset
```

You'll be prompted to:
1. Select which packages changed (space to select, enter to confirm)
2. Choose bump type per package: `patch` (bug fix), `minor` (new feature), `major` (breaking change)
3. Write a summary of the change

This creates a markdown file in `.changeset/` that gets committed with your PR.

### When to add a changeset

- Any user-facing change to a published package
- Bug fixes, new features, breaking changes
- Do NOT add changesets for: docs-only changes, test-only changes, internal tooling

### Changeset examples

**Patch** (bug fix):
```
---
"@discountkit/shopify": patch
---

Fix date parsing for Shopify discount schedules with timezone offsets.
```

**Minor** (new feature):
```
---
"@discountkit/core": minor
"@discountkit/react": minor
---

Add `useCodeGenerator` hook for generating discount code previews.
```

**Major** (breaking change):
```
---
"@discountkit/core": major
"@discountkit/shopify": major
"@discountkit/bigcommerce": major
"@discountkit/woocommerce": major
"@discountkit/magento": major
---

Rename `Incentive` type to `Discount` across all packages.
```

## Release Process

### Automated (recommended)

1. Push changesets to `main` (via merged PRs)
2. The **Release** workflow detects pending changesets and opens a "Version Packages" PR
3. The PR shows all version bumps and changelogs — review it
4. Merge the PR to publish all updated packages to npm

### Manual (emergency)

```bash
# 1. Build and verify
pnpm build
pnpm test
pnpm typecheck
pnpm lint

# 2. Version packages (applies changesets, updates CHANGELOG.md)
pnpm version-packages

# 3. Review changes
git diff

# 4. Commit and push
git add .
git commit -m "chore: version packages"
git push

# 5. Publish with provenance
pnpm release
```

### Manual publish via GitHub Actions

Use the **Publish** workflow (`workflow_dispatch`) from the Actions tab:
- Toggle "Dry run" for a test publish
- Requires `NPM_TOKEN` secret configured

## npm Configuration

### Required secrets

| Secret | Description |
|--------|-------------|
| `NPM_TOKEN` | npm automation token with publish access to `@discountkit` scope |
| `GITHUB_TOKEN` | Automatic — used by Changesets bot for PR creation |

### Package access

All packages publish as `public` under the `@discountkit` scope. This is configured in `.changeset/config.json`:

```json
{
  "access": "public"
}
```

### Provenance

Published packages include npm provenance attestations, linking each published version to the exact GitHub Actions run and commit that produced it. This is enabled via the `NPM_CONFIG_PROVENANCE` environment variable in the publish workflow.

## CI Pipeline

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| **CI** | PR + push to main | Lint, typecheck, test (Node 18/20/22), build, bundle size, export verification |
| **Release** | Push to main | Changesets bot — creates "Version Packages" PR |
| **Publish** | Manual dispatch | Direct npm publish (emergency use) |
| **Docs** | Push to main (docs/ or packages/*/src/) | Build and deploy Starlight docs to GitHub Pages |

## Bundle Size Tracking

Bundle sizes are tracked via [size-limit](https://github.com/ai/size-limit) in CI. Limits are configured in the root `package.json` under `"size-limit"`.

To check locally:

```bash
pnpm build
pnpm size
```

## Verify Dual ESM/CJS

After building, verify exports work in both module systems:

```bash
# ESM
node --input-type=module -e "import { createIncentive } from './packages/core/dist/index.js'; console.log(typeof createIncentive)"

# CJS
node -e "const { createIncentive } = require('./packages/core/dist/index.cjs'); console.log(typeof createIncentive)"
```

Each package's `package.json` includes:
- `"exports"` — conditional exports for ESM (`import`) and CJS (`require`) with types
- `"main"` — CJS entry point
- `"module"` — ESM entry point
- `"types"` — TypeScript declarations
- `"files": ["dist"]` — only dist is published
