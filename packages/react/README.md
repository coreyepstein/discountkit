# @discountkit/react

Headless React hooks and compound components for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core @discountkit/react
```

## Hooks

### useIncentive

Form state management for the universal discount model.

```typescript
import { useIncentive } from "@discountkit/react";

function DiscountForm() {
  const { incentive, setField, reset, validate, errors } = useIncentive({
    title: "New Discount",
    value: { type: "percentage", percentage: 0.1 },
  });

  return (
    <input
      value={incentive.title}
      onChange={(e) => setField("title", e.target.value)}
    />
  );
}
```

### useDiscountAdapter

CRUD operations with loading and error states.

```typescript
import { useDiscountAdapter } from "@discountkit/react";

const { create, read, update, remove, loading, error } = useDiscountAdapter(adapter);
```

### useProductSearch

Debounced product and collection search.

```typescript
import { useProductSearch } from "@discountkit/react";

const { results, search, loading } = useProductSearch(adapter);
```

### useCapabilityCheck

Real-time platform validation as the user builds a discount.

```typescript
import { useCapabilityCheck } from "@discountkit/react";

const { warnings, errors, valid } = useCapabilityCheck(adapter, incentive);
```

### useCodeGenerator

Preview generated discount codes.

```typescript
import { useCodeGenerator } from "@discountkit/react";

const { code, regenerate } = useCodeGenerator({ prefix: "SUMMER" });
```

## Compound Components

Unstyled compound components following Radix UI patterns:

```tsx
import { IncentiveForm } from "@discountkit/react";

<IncentiveForm adapter={adapter} onSubmit={handleSubmit}>
  <IncentiveForm.Value />
  <IncentiveForm.Scope />
  <IncentiveForm.Conditions />
  <IncentiveForm.Limits />
  <IncentiveForm.Schedule />
  <IncentiveForm.Code />
  <IncentiveForm.Subscription />
  <IncentiveForm.Capabilities />
</IncentiveForm>
```

- `data-dk-*` attributes for styling hooks
- `asChild` prop (Radix pattern) for DOM composition
- WAI-ARIA compliant interactive elements
- Zero styles -- pure HTML semantics

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
