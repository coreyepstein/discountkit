# DiscountKit

> Universal discount language, platform adapters, and UI primitives for ecommerce.

DiscountKit provides a **universal discount model** that normalizes the wildly different discount APIs across Shopify, BigCommerce, WooCommerce, and Magento into a single, type-safe representation -- with zero data loss.

## Packages

| Package | Description | Status |
|---------|-------------|--------|
| `@discountkit/core` | Universal types, schemas, and adapter interface | Pre-release |
| `@discountkit/shopify` | Shopify Admin GraphQL adapter | Pre-release |
| `@discountkit/bigcommerce` | BigCommerce REST v2 adapter | Pre-release |
| `@discountkit/woocommerce` | WooCommerce REST v3 adapter | Pre-release |
| `@discountkit/magento` | Magento 2 REST adapter | Pre-release |
| `@discountkit/react` | Headless React hooks and compound components | Pre-release |
| `@discountkit/ui` | Styled UI kit with theme support | Pre-release |

## Why DiscountKit?

Every ecommerce platform has its own discount API with different field names, data shapes, and capabilities. Building discount management across platforms means writing brittle, platform-specific code that silently drops features when translating between systems.

DiscountKit solves this with:

- **Universal discount atoms** -- one type system that captures every platform's capabilities
- **Lossless adapters** -- platform-specific fields preserved in typed extensions
- **Capability validation** -- know what a platform supports before you create
- **Headless React primitives** -- build any discount UI, any platform
- **Styled UI kit** -- drop-in discount management with theme support

## Quick Start

```bash
pnpm add @discountkit/core @discountkit/shopify
```

```typescript
import { createIncentive } from "@discountkit/core";
import { ShopifyAdapter } from "@discountkit/shopify";

// Create a universal discount
const incentive = createIncentive({
  title: "Summer Sale 20%",
  value: { type: "percentage", percentage: 0.2 },
  code: { type: "static", code: "SUMMER20" },
});

// Push to Shopify
const shopify = new ShopifyAdapter({
  shop: "my-store.myshopify.com",
  accessToken: "shpat_...",
});

const result = await shopify.create(incentive);
```

## Development

```bash
pnpm install    # Install dependencies
pnpm build      # Build all packages
pnpm test       # Run tests
pnpm lint       # Lint
pnpm typecheck  # Type check
```

## License

[MIT](./LICENSE)
