# @discountkit/bigcommerce

BigCommerce REST v2 adapter for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core @discountkit/bigcommerce
```

## Usage

```typescript
import { createIncentive } from "@discountkit/core";
import { BigCommerceAdapter } from "@discountkit/bigcommerce";

const adapter = new BigCommerceAdapter({
  storeHash: "abc123",
  accessToken: "...",
});

const incentive = createIncentive({
  title: "Welcome 15%",
  value: { type: "percentage", percentage: 0.15 },
  code: { type: "static", code: "WELCOME15" },
});

// Check capabilities before creating
const validation = adapter.validateCapabilities(incentive);
validation.warnings.forEach((w) => console.warn(w.message));

const result = await adapter.create(incentive);
```

## Capability Limitations

| Feature | Status | Notes |
|---------|--------|-------|
| Dynamic codes | Warning | Treated as static code |
| Auto-apply | Warning | Static code required instead |
| Subscription discounts | Warning | Setting ignored |
| Buy X Get Y | Error | Cannot be represented natively |

## Platform-Specific Notes

- Uses BigCommerce REST v2 Coupons API
- Maps all 6 coupon types: `percentage_discount`, `per_item_discount`, `per_total_discount`, `shipping_discount`, `free_shipping`, `promotion`
- Handles BigCommerce quirks: numeric IDs, `applies_to.ids=[0]` means all, RFC 2822 date format
- BigCommerce-specific fields preserved in `extensions.bigcommerce`

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
