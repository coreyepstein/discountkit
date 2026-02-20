# Contributing to DiscountKit

Thank you for your interest in contributing to DiscountKit! This guide covers everything you need to get started.

## Development Setup

### Prerequisites

- **Node.js** >= 18.0.0
- **pnpm** >= 9.0.0

### Getting Started

```bash
# Fork and clone
git clone https://github.com/<your-username>/discountkit.git
cd discountkit

# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Verify everything passes
pnpm lint && pnpm typecheck
```

### Project Structure

```
discountkit/
  packages/
    core/           Universal types, Zod schemas, adapter interface, test utilities
    shopify/        Shopify Admin GraphQL adapter
    bigcommerce/    BigCommerce REST v2 adapter
    woocommerce/    WooCommerce REST v3 adapter
    magento/        Magento 2 REST adapter
    react/          Headless React hooks and compound components
    ui/             Styled UI kit with theme support
  docs/             Documentation site (Starlight)
  examples/         Working example apps
  scripts/          Build and verification scripts
```

### Key Scripts

| Command | Description |
|---------|-------------|
| `pnpm build` | Build all packages (tsup, dual ESM/CJS) |
| `pnpm test` | Run all tests (vitest) |
| `pnpm test:watch` | Run tests in watch mode |
| `pnpm test:coverage` | Run tests with coverage report |
| `pnpm lint` | Lint all packages (ESLint) |
| `pnpm typecheck` | Type check all packages (TypeScript) |
| `pnpm changeset` | Create a changeset for your changes |
| `pnpm size` | Check bundle sizes (size-limit) |
| `pnpm verify-exports` | Verify package exports resolve correctly |

## How to Add a New Adapter

Adding a platform adapter is one of the highest-impact contributions you can make. Here is the process:

### 1. Scaffold the package

```bash
mkdir -p packages/<platform>/src/__tests__
```

Create `packages/<platform>/package.json`:

```json
{
  "name": "@discountkit/<platform>",
  "version": "0.0.1",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
      "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }
    }
  },
  "peerDependencies": {
    "@discountkit/core": "workspace:*"
  }
}
```

### 2. Define platform types

Create `packages/<platform>/src/types.ts` with the platform's native discount type. Study the platform's actual API response shape -- don't invent fields.

### 3. Implement `PlatformAdapter<T>`

Create `packages/<platform>/src/adapter.ts` implementing:

- `create()` / `read()` / `update()` / `delete()` / `list()` -- CRUD via the platform API
- `toNormalized()` -- platform native format to universal `Incentive`
- `fromNormalized()` -- universal `Incentive` to platform native format
- `validateCapabilities()` -- declare what the platform supports

#### Capability validation rules

- Return **warnings** for features that work but lose data (e.g., "dynamic codes treated as static")
- Return **errors** for features that cannot be represented at all (e.g., "BXGY not supported")
- Document every warning/error with a human-readable message

### 4. Write round-trip tests

The critical test is `assertIncentiveRoundTrip` from `@discountkit/core`:

```typescript
import { assertIncentiveRoundTrip, createIncentive } from "@discountkit/core";

it("round-trips a percentage discount", () => {
  const incentive = createIncentive({
    title: "Test",
    value: { type: "percentage", percentage: 0.15 },
  });

  assertIncentiveRoundTrip(adapter, incentive);
});
```

This serializes to platform format, back to normalized, and asserts deep equality (minus extensions). Write round-trip tests for every value type your adapter supports.

### 5. Add capability validation tests

```typescript
it("warns about unsupported features", () => {
  const incentive = createIncentive({
    title: "Test",
    value: { type: "bxgy", /* ... */ },
  });

  const result = adapter.validateCapabilities(incentive);
  expect(result.valid).toBe(false); // or check warnings
});
```

### 6. Add to workspace

Add your package to `pnpm-workspace.yaml` (already covered by `packages/*` glob), then:

```bash
pnpm install
pnpm build
pnpm test
```

### 7. Add a README

Create `packages/<platform>/README.md` following the pattern of existing adapter READMEs. Include:
- Install command
- Minimal usage example
- Platform-specific quirks and limitations
- Link back to the main repo

## How to Add a Universal Field

Adding a new field to the universal `Incentive` model affects every adapter. Follow this process carefully:

### 1. Add the Zod schema

Edit `packages/core/src/schemas/` to add your new schema. Follow the existing pattern:

```typescript
export const MyNewSchema = z.object({
  field1: z.string(),
  field2: z.number().optional(),
});

export type MyNew = z.infer<typeof MyNewSchema>;
```

### 2. Update `IncentiveSchema`

Add the new field to the `IncentiveSchema` in `packages/core/src/schemas/incentive.ts`. Make it optional if not all discounts need it.

### 3. Update the factory

Update `createIncentive()` in `packages/core/src/factory.ts` with sensible defaults for the new field.

### 4. Update every adapter

For each adapter (`shopify`, `bigcommerce`, `woocommerce`, `magento`):

- **If the platform supports it**: Map the field in `toNormalized()` and `fromNormalized()`
- **If the platform does not support it**: Add a warning in `validateCapabilities()`
- Update round-trip tests to include the new field

### 5. Update React hooks and components

If the field is user-facing, add form controls in `@discountkit/react` and styled variants in `@discountkit/ui`.

### 6. Update docs

Add the field to the platform comparison table in the root README and the docs site.

## Pull Request Conventions

### Branch naming

```
feat/short-description    # New feature
fix/short-description     # Bug fix
docs/short-description    # Documentation
refactor/short-description # Refactoring
```

### Commit messages

Use [conventional commits](https://www.conventionalcommits.org/):

```
feat(shopify): add subscription discount support
fix(core): handle undefined scope in createIncentive
docs: update platform comparison table
chore: upgrade vitest to 2.2
```

### PR checklist

Before submitting:

- [ ] All CI checks pass (`pnpm build && pnpm test && pnpm lint && pnpm typecheck`)
- [ ] Changeset added for user-facing changes (`pnpm changeset`)
- [ ] Tests cover new functionality
- [ ] TypeScript strict mode -- no `any` types
- [ ] JSDoc on all public exports

### Review process

1. Open a PR against `main`
2. CI runs automatically (lint, typecheck, test, build)
3. A maintainer reviews the code
4. Once approved, the PR is squash-merged

## Code Style

- **TypeScript strict mode** -- `strict: true` in tsconfig
- **ESM-first** -- all packages use `type: "module"`
- **Prettier** for formatting (run via editor or `pnpm prettier --write .`)
- **ESLint** for linting (`pnpm lint`)
- **No runtime CSS-in-JS** -- the UI kit uses CSS custom properties
- **Minimal dependencies** -- adapters use native `fetch`, no SDK dependencies
- **Zod for validation** -- all schemas defined with Zod, types inferred

## Reporting Issues

- Use [GitHub Issues](https://github.com/coreyepstein/discountkit/issues) for bug reports and feature requests
- Use [GitHub Discussions](https://github.com/coreyepstein/discountkit/discussions) for questions and general conversation
- Include reproduction steps and platform/adapter details for bug reports
