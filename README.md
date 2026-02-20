<p align="center">
  <img src="https://raw.githubusercontent.com/coreyepstein/discountkit/main/.github/assets/logo.svg" alt="DiscountKit" width="400" />
</p>

<p align="center">
  Universal discount language, platform adapters, and UI primitives for ecommerce.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@discountkit/core"><img src="https://img.shields.io/npm/v/@discountkit/core?label=%40discountkit%2Fcore&color=0a0a0a" alt="npm @discountkit/core" /></a>
  <a href="https://github.com/coreyepstein/discountkit/actions/workflows/ci.yml"><img src="https://github.com/coreyepstein/discountkit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://codecov.io/gh/coreyepstein/discountkit"><img src="https://codecov.io/gh/coreyepstein/discountkit/branch/main/graph/badge.svg" alt="Coverage" /></a>
  <a href="https://github.com/coreyepstein/discountkit/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-0a0a0a" alt="License: MIT" /></a>
</p>

---

## Why DiscountKit?

Every ecommerce platform has its own discount API -- different field names, different data shapes, different capabilities. Building discount management across platforms means writing brittle, platform-specific code that **silently drops features** when translating between systems.

DiscountKit solves this with a single **universal discount model** that captures every platform's capabilities without lossy normalization:

- **Universal discount atoms** -- one type system for percentage, fixed amount, free shipping, and BXGY discounts across all platforms
- **Lossless round-trip adapters** -- platform-specific fields preserved in typed `extensions`, zero data loss on normalize/denormalize
- **Capability validation before you create** -- know exactly what a platform supports (and what it silently drops) before making API calls
- **Headless React primitives** -- hooks and compound components for building any discount UI, any platform
- **Styled UI kit** -- drop-in discount management with CSS custom property theming (light, dark, system)

## Quick Start

```bash
npm install @discountkit/core @discountkit/shopify
```

### Create a discount and push to Shopify

```typescript
import { createIncentive } from "@discountkit/core";
import { ShopifyAdapter } from "@discountkit/shopify";

const incentive = createIncentive({
  title: "Summer Sale 20%",
  value: { type: "percentage", percentage: 0.2 },
  code: { type: "static", code: "SUMMER20" },
});

const shopify = new ShopifyAdapter({
  shop: "my-store.myshopify.com",
  accessToken: "shpat_...",
});

const result = await shopify.create(incentive);
```

### Same discount, different platform -- zero changes

```typescript
import { BigCommerceAdapter } from "@discountkit/bigcommerce";

// Same incentive object, different adapter
const bigcommerce = new BigCommerceAdapter({
  storeHash: "abc123",
  accessToken: "...",
});

// Check what this platform supports before creating
const validation = bigcommerce.validateCapabilities(incentive);
if (validation.warnings.length > 0) {
  validation.warnings.forEach((w) => console.warn(w.message));
}

const result = await bigcommerce.create(incentive);
```

### Read from one platform, write to another

```typescript
import { ShopifyAdapter } from "@discountkit/shopify";
import { WooCommerceAdapter } from "@discountkit/woocommerce";

const shopify = new ShopifyAdapter({ shop: "...", accessToken: "..." });
const woo = new WooCommerceAdapter({ url: "...", consumerKey: "...", consumerSecret: "..." });

// Read from Shopify, get universal format
const result = await shopify.read("gid://shopify/DiscountCodeNode/123");
if (result.success) {
  const universal = shopify.toNormalized(result.data);

  // Push to WooCommerce -- same data, different platform
  await woo.create(universal);
}
```

## Platform Comparison

Every adapter exposes **capability validation** so you know exactly what works before making API calls.

| Feature | Shopify | BigCommerce | WooCommerce | Magento |
|---------|:-------:|:-----------:|:-----------:|:-------:|
| Percentage discount | Yes | Yes | Yes | Yes |
| Fixed amount discount | Yes | Yes | Yes | Yes |
| Free shipping | Yes | Yes | Yes | Warn |
| Buy X Get Y | Yes | Error | Warn | Yes |
| Static codes | Yes | Yes | Yes | Yes |
| Dynamic codes | Yes | Warn | Warn | Yes |
| Auto-apply (no code) | Yes | Warn | Warn | Yes |
| Subscription discounts | Yes | Warn | Warn | Warn |
| Per-type combine rules | Yes | Yes | Warn | Warn |
| Country restrictions | Yes | Yes | Yes | Warn |
| Customer segments | Yes | Yes | Yes | Yes |
| Product/collection scope | Yes | Yes | Yes | Yes |

**Yes** = fully supported | **Warn** = creates with warnings (feature silently dropped or approximated) | **Error** = blocks creation (cannot be represented)

## Packages

| Package | Description | |
|---------|-------------|---|
| [`@discountkit/core`](./packages/core) | Universal types, Zod schemas, adapter interface, test utilities | [![npm](https://img.shields.io/npm/v/@discountkit/core?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/core) |
| [`@discountkit/shopify`](./packages/shopify) | Shopify Admin GraphQL adapter | [![npm](https://img.shields.io/npm/v/@discountkit/shopify?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/shopify) |
| [`@discountkit/bigcommerce`](./packages/bigcommerce) | BigCommerce REST v2 adapter | [![npm](https://img.shields.io/npm/v/@discountkit/bigcommerce?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/bigcommerce) |
| [`@discountkit/woocommerce`](./packages/woocommerce) | WooCommerce REST v3 adapter | [![npm](https://img.shields.io/npm/v/@discountkit/woocommerce?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/woocommerce) |
| [`@discountkit/magento`](./packages/magento) | Magento 2 REST adapter | [![npm](https://img.shields.io/npm/v/@discountkit/magento?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/magento) |
| [`@discountkit/react`](./packages/react) | Headless React hooks + compound components | [![npm](https://img.shields.io/npm/v/@discountkit/react?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/react) |
| [`@discountkit/ui`](./packages/ui) | Styled UI kit with light/dark/system themes | [![npm](https://img.shields.io/npm/v/@discountkit/ui?color=0a0a0a&label=)](https://www.npmjs.com/package/@discountkit/ui) |

## Architecture

```
@discountkit/core          Universal Incentive model + Zod schemas
    |
    +-- @discountkit/shopify        Shopify Admin GraphQL
    +-- @discountkit/bigcommerce    BigCommerce REST v2
    +-- @discountkit/woocommerce    WooCommerce REST v3
    +-- @discountkit/magento        Magento 2 REST
    |
@discountkit/react         Headless hooks + compound components
    |
@discountkit/ui            Styled components + CSS themes
```

Every adapter implements `PlatformAdapter<T>` with a standard interface:

```typescript
interface PlatformAdapter<T> {
  create(incentive: Incentive): Promise<PlatformResult<T>>;
  read(id: string): Promise<PlatformResult<T>>;
  update(id: string, incentive: Incentive): Promise<PlatformResult<T>>;
  delete(id: string): Promise<PlatformResult<boolean>>;
  list(filters?: ListFilters): Promise<PlatformResult<T[]>>;
  toNormalized(platformDiscount: T): Incentive;
  fromNormalized(incentive: Incentive): T;
  validateCapabilities(incentive: Incentive): ValidationResult;
}
```

## Examples

| Example | Description |
|---------|-------------|
| [`examples/nextjs-shopify`](./examples/nextjs-shopify) | Next.js app with Shopify adapter + styled UI |
| [`examples/react-multi-platform`](./examples/react-multi-platform) | React app showing platform switching |
| [`examples/node-api-only`](./examples/node-api-only) | Express server using adapters without React |

## Development

```bash
pnpm install      # Install dependencies
pnpm build        # Build all packages
pnpm test         # Run tests
pnpm lint         # Lint
pnpm typecheck    # Type check
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the full development guide.

## License

[MIT](./LICENSE)
