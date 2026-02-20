/**
 * @discountkit/magento
 *
 * Magento 2 REST adapter for DiscountKit.
 */
export const VERSION = "0.0.1";

export { MagentoAdapter } from "./adapter.js";
export type {
  MagentoAdapterConfig,
  MagentoSalesRule,
  MagentoSimpleAction,
  MagentoCouponType,
  MagentoCondition,
  MagentoCoupon,
  MagentoApiError,
  MagentoSearchResponse,
} from "./types.js";
