import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

export default defineConfig({
  site: "https://discountkit.dev",
  integrations: [
    starlight({
      title: "DiscountKit",
      description:
        "Universal discount language, platform adapters, and UI primitives for ecommerce.",
      social: {
        github: "https://github.com/coreyepstein/discountkit",
      },
      editLink: {
        baseUrl:
          "https://github.com/coreyepstein/discountkit/edit/main/docs/",
      },
      sidebar: [
        {
          label: "Getting Started",
          items: [
            { label: "Overview", slug: "guides/overview" },
            { label: "Quick Start", slug: "guides/getting-started" },
            { label: "Universal Language", slug: "guides/universal-language" },
          ],
        },
        {
          label: "Adapters",
          items: [
            { label: "Shopify", slug: "adapters/shopify" },
            { label: "BigCommerce", slug: "adapters/bigcommerce" },
            { label: "WooCommerce", slug: "adapters/woocommerce" },
            { label: "Magento", slug: "adapters/magento" },
            { label: "Platform Comparison", slug: "adapters/comparison" },
          ],
        },
        {
          label: "React",
          items: [
            { label: "Hooks", slug: "api/hooks" },
            { label: "Compound Components", slug: "api/components" },
            { label: "Styled UI Kit", slug: "api/ui-kit" },
          ],
        },
        {
          label: "API Reference",
          items: [
            { label: "Core Types", slug: "api/core-types" },
            { label: "Adapter Interface", slug: "api/adapter-interface" },
            { label: "Errors", slug: "api/errors" },
          ],
        },
        {
          label: "Guides",
          items: [
            { label: "Migration Guide", slug: "guides/migration" },
            { label: "Contributing", slug: "guides/contributing" },
          ],
        },
      ],
    }),
  ],
});
