import { ShopifyAdapter } from "@discountkit/shopify";

/**
 * Server-side Shopify adapter instance.
 * Credentials from environment variables.
 */
export const shopifyAdapter = new ShopifyAdapter({
  shop: process.env.SHOPIFY_SHOP ?? "demo-store.myshopify.com",
  accessToken: process.env.SHOPIFY_ACCESS_TOKEN ?? "",
});
