/**
 * @discountkit/woocommerce
 *
 * WooCommerce REST v3 adapter for DiscountKit.
 */
export const VERSION = "0.0.1";

export { WooCommerceAdapter } from "./adapter.js";
export type {
  WooCommerceAdapterConfig,
  WooCoupon,
  WooCouponType,
  WooCommerceApiError,
} from "./types.js";
