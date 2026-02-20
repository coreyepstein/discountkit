# @discountkit/ui

Styled UI kit with theme support for [DiscountKit](https://github.com/coreyepstein/discountkit).

## Install

```bash
npm install @discountkit/core @discountkit/react @discountkit/ui
```

## Usage

```tsx
import { DiscountManager } from "@discountkit/ui";
import "@discountkit/ui/styles.css";

function App() {
  return (
    <DiscountManager
      adapter={shopifyAdapter}
      theme="dark"
      onSave={handleSave}
    />
  );
}
```

## Themes

Three built-in themes via CSS custom properties:

```tsx
// Light theme
<DiscountManager theme="light" />

// Dark theme
<DiscountManager theme="dark" />

// System preference (prefers-color-scheme)
<DiscountManager theme="system" />
```

### Custom theming

Override CSS custom properties to match your brand:

```css
[data-dk-theme] {
  --dk-bg: #1a1a2e;
  --dk-text: #eaeaea;
  --dk-primary: #e94560;
  --dk-border: #333;
}
```

## What's Included

Pre-styled versions of all `@discountkit/react` compound components:

- Modals and drawers for discount creation/editing
- Select dropdowns and multi-selects for product/collection targeting
- Sliders for percentage values
- Date pickers for scheduling
- Toggle switches for feature flags
- Search with autocomplete for products and collections
- Capability warning badges

## Bundle Size

Target: <50KB gzipped (CSS + JS combined). Import the stylesheet separately:

```typescript
// JS components
import { DiscountManager } from "@discountkit/ui";

// CSS (can be loaded via <link> or bundler)
import "@discountkit/ui/styles.css";
```

## License

[MIT](https://github.com/coreyepstein/discountkit/blob/main/LICENSE)
