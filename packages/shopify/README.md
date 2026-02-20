# @discountkit/shopify

Shopify Admin GraphQL adapter for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core @discountkit/shopify
```

## Usage

```typescript
import { createIncentive } from "@discountkit/core";
import { ShopifyAdapter } from "@discountkit/shopify";

const adapter = new ShopifyAdapter({
  shop: "my-store.myshopify.com",
  accessToken: "shpat_...",
  apiVersion: "2024-10", // optional, defaults to 2024-10
});

// Create
const incentive = createIncentive({
  title: "Summer Sale 20%",
  value: { type: "percentage", percentage: 0.2 },
  code: { type: "static", code: "SUMMER20" },
});
const result = await adapter.create(incentive);

// Read
const discount = await adapter.read("gid://shopify/DiscountCodeNode/123");

// Normalize to universal format
if (discount.success) {
  const universal = adapter.toNormalized(discount.data);
}
```

## Supported Features

Shopify supports **all** features in the universal model. `validateCapabilities()` returns no warnings or errors.

### Mutation Routing

The adapter automatically selects the correct Shopify GraphQL mutation based on discount type and code type:

| Value Type | Code Type | Shopify Mutation |
|------------|-----------|-----------------|
| percentage / fixed_amount | static / dynamic | `discountCodeBasicCreate` |
| free_shipping | static / dynamic | `discountCodeFreeShippingCreate` |
| bxgy | static / dynamic | `discountCodeBxgyCreate` |
| percentage / fixed_amount | auto_apply | `discountAutomaticBasicCreate` |
| free_shipping | auto_apply | `discountAutomaticFreeShippingCreate` |
| bxgy | auto_apply | `discountAutomaticBxgyCreate` |

## Platform-Specific Notes

- Uses raw `fetch` for GraphQL calls (no Shopify SDK dependency)
- Shopify-specific fields are preserved in `extensions.shopify`
- Discount IDs follow Shopify GID format: `gid://shopify/DiscountCodeNode/...`

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
