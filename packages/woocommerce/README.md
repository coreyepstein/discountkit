# @discountkit/woocommerce

WooCommerce REST v3 adapter for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core @discountkit/woocommerce
```

## Usage

```typescript
import { createIncentive } from "@discountkit/core";
import { WooCommerceAdapter } from "@discountkit/woocommerce";

const adapter = new WooCommerceAdapter({
  url: "https://my-store.com",
  consumerKey: "ck_...",
  consumerSecret: "cs_...",
});

const incentive = createIncentive({
  title: "Flash Sale 10%",
  value: { type: "percentage", percentage: 0.1 },
  code: { type: "static", code: "FLASH10" },
});

const result = await adapter.create(incentive);
```

## Capability Limitations

| Feature | Status | Notes |
|---------|--------|-------|
| Auto-apply | Warning | Static coupon code required |
| Buy X Get Y | Warning | Created as 0% percentage type |
| Subscription discounts | Warning | Ignored; consider WooCommerce Subscriptions plugin |
| Per-type combine rules | Warning | Flattened to binary `individual_use` toggle |
| Dynamic codes | Warning | Treated as static code |

## Platform-Specific Notes

- Uses WooCommerce REST v3 API (`/wp-json/wc/v3/coupons`)
- Maps coupon types: `percent`, `fixed_cart`, `fixed_product` + `free_shipping` boolean
- `individual_use` is a single boolean (can/cannot combine), unlike Shopify's per-type granularity
- WooCommerce-specific fields preserved in `extensions.woocommerce`: `exclude_sale_items`, `limit_usage_to_x_items`, `maximum_amount`

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
