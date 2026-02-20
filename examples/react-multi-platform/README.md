# React Multi-Platform Example

A React app demonstrating platform switching with DiscountKit's headless hooks.

## Features

- Platform selector (Shopify, BigCommerce, WooCommerce, Magento)
- Real-time capability validation per platform
- Same discount model across all platforms
- Headless hooks with custom UI

## Setup

From the monorepo root:

```bash
pnpm install
pnpm build
```

Then:

```bash
cd examples/react-multi-platform
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173).

## How It Works

This example uses **headless hooks** (not the styled UI kit) to demonstrate building a custom discount form that adapts to platform capabilities.

### Platform Switching

```tsx
const adapters = {
  shopify: new ShopifyAdapter({ ... }),
  bigcommerce: new BigCommerceAdapter({ ... }),
  woocommerce: new WooCommerceAdapter({ ... }),
  magento: new MagentoAdapter({ ... }),
};

const [platform, setPlatform] = useState("shopify");
const adapter = adapters[platform];
```

### Capability-Aware UI

```tsx
const { warnings, errors, isValid } = useCapabilityCheck(adapter, incentive);

// Disable BXGY option when BigCommerce is selected
<option disabled={!isValid} value="bxgy">Buy X Get Y</option>
```

### Same Data, Different Platform

```tsx
// Create the same discount on any platform
const { create } = useDiscountAdapter(adapter);
await create(incentive);
```
