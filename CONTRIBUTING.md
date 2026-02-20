# Contributing to DiscountKit

Thank you for your interest in contributing to DiscountKit! This document provides guidelines and instructions for contributing.

## Development Setup

1. **Fork and clone** the repository
2. **Install dependencies**: `pnpm install`
3. **Build all packages**: `pnpm build`
4. **Run tests**: `pnpm test`

## Project Structure

```
packages/
  core/         - Universal discount types and schemas
  shopify/      - Shopify Admin GraphQL adapter
  bigcommerce/  - BigCommerce REST v2 adapter
  woocommerce/  - WooCommerce REST v3 adapter
  magento/      - Magento 2 REST adapter
  react/        - Headless React hooks and compound components
  ui/           - Styled UI kit with theme support
```

## Development Workflow

1. Create a feature branch from `main`
2. Make your changes
3. Add tests for new functionality
4. Run the quality checks:
   ```bash
   pnpm build
   pnpm test
   pnpm lint
   pnpm typecheck
   ```
5. Add a changeset: `pnpm changeset`
6. Submit a pull request

## Adding a New Adapter

1. Create a new package in `packages/`
2. Implement the `PlatformAdapter` interface from `@discountkit/core`
3. Write `toNormalized` and `fromNormalized` mappers
4. Add round-trip tests using `assertIncentiveRoundTrip` from core
5. Document platform-specific quirks in the package README

## Adding a Universal Field

1. Add the Zod schema to `packages/core/src/schemas/`
2. Update the `IncentiveSchema`
3. Update all adapters to handle the new field (or explicitly skip with a capability warning)
4. Add tests across all packages

## Pull Request Conventions

- Use [conventional commits](https://www.conventionalcommits.org/) for PR titles
- Include a changeset for user-facing changes
- All CI checks must pass
- Keep PRs focused on a single concern

## Code Style

- TypeScript strict mode
- ESM-first (`type: "module"`)
- Prettier for formatting
- ESLint for linting
