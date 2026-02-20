# Next.js + Shopify Example

A Next.js application demonstrating DiscountKit with the Shopify adapter and styled UI kit.

## Features

- Shopify Admin GraphQL discount management
- Styled discount form with dark theme
- Capability validation
- Create, read, and list operations

## Setup

### 1. Install Dependencies

From the monorepo root:

```bash
pnpm install
pnpm build
```

### 2. Configure Environment

Create `.env.local`:

```env
SHOPIFY_SHOP=my-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_...
```

### 3. Run

```bash
cd examples/nextjs-shopify
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## How It Works

### Server-Side Adapter

The Shopify adapter is initialized server-side with credentials:

```typescript
// src/lib/shopify.ts
const adapter = new ShopifyAdapter({
  shop: process.env.SHOPIFY_SHOP!,
  accessToken: process.env.SHOPIFY_ACCESS_TOKEN!,
});
```

### Client-Side UI

The styled form handles user input:

```tsx
<ThemeProvider defaultTheme="dark">
  <StyledIncentiveForm onSubmit={handleCreate}>
    <StyledIncentiveForm.Value />
    <StyledIncentiveForm.Code />
    <button type="submit" className="dk-button">Create</button>
  </StyledIncentiveForm>
</ThemeProvider>
```

### Server Action

Form submission calls a server action that creates the discount via the adapter:

```typescript
"use server";
export async function createDiscount(incentive: Incentive) {
  return adapter.create(incentive);
}
```
