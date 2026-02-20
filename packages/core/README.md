# @discountkit/core

Universal discount types, Zod schemas, adapter interface, and test utilities for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core
```

## Usage

```typescript
import { createIncentive, IncentiveSchema } from "@discountkit/core";

// Create a universal discount with sensible defaults
const incentive = createIncentive({
  title: "Summer Sale 20%",
  value: { type: "percentage", percentage: 0.2 },
  code: { type: "static", code: "SUMMER20" },
});

// Validate with Zod
const parsed = IncentiveSchema.parse(incentive);
```

## What's Included

### Schemas (Zod)

- `IncentiveSchema` -- the root discount model
- `ValueSchema` -- percentage, fixed_amount, free_shipping, bxgy
- `ScopeSchema` -- all, products, collections, variants
- `ConditionSchema` -- minimum_subtotal, minimum_quantity, customer_eligibility, country_restriction
- `LimitSchema` -- totalUses, usesPerCustomer, combinesWith
- `ScheduleSchema` -- startsAt, endsAt, timezone
- `CodeSchema` -- static, dynamic, auto_apply
- `SubscriptionSchema` -- one-time, subscription, recurringCycleLimit

### Adapter Interface

`PlatformAdapter<T>` -- the contract every platform adapter implements (create, read, update, delete, list, toNormalized, fromNormalized, validateCapabilities).

### Error Types

- `DiscountKitError` -- base error
- `PlatformError` -- platform API errors
- `ValidationError` -- schema validation errors
- `UnsupportedFeatureError` -- capability mismatches

### Test Utilities

- `createMockAdapter()` -- mock adapter factory for testing
- `assertIncentiveRoundTrip()` -- verifies lossless normalize/denormalize cycle

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
