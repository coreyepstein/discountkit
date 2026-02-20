# @discountkit/magento

Magento 2 REST adapter for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core @discountkit/magento
```

## Usage

```typescript
import { createIncentive } from "@discountkit/core";
import { MagentoAdapter } from "@discountkit/magento";

const adapter = new MagentoAdapter({
  baseUrl: "https://my-magento.com",
  accessToken: "...",
});

const incentive = createIncentive({
  title: "Holiday 25%",
  value: { type: "percentage", percentage: 0.25 },
  code: { type: "static", code: "HOLIDAY25" },
});

const result = await adapter.create(incentive);
```

## Capability Limitations

| Feature | Status | Notes |
|---------|--------|-------|
| Per-type combine rules | Warning | Flattened to `stop_rules_processing` boolean |
| Country restrictions | Warning | Not natively supported via sales rules; use website-level restrictions |
| Subscription discounts | Warning | Setting ignored |
| Free shipping | Warning | Implemented via `apply_to_shipping` on a percentage rule |

## Platform-Specific Notes

- Uses Magento 2 REST API (`/rest/V1/salesRules` and `/rest/V1/coupons`)
- **Two-step creation**: creates a sales rule first, then creates coupon code(s) linked to the rule
- Maps discount types: `by_percent`, `by_fixed`, `cart_fixed`, `buy_x_get_y`
- `auto_apply` maps to `coupon_type: NO_COUPON`; `dynamic` maps to `use_auto_generation: true`
- Parses Magento's condition tree for common cases (product IDs, category IDs, subtotal)
- Magento-specific fields preserved in `extensions.magento`

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
