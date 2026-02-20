/**
 * @discountkit/shopify
 *
 * Shopify Admin GraphQL adapter for DiscountKit.
 */
export const VERSION = "0.0.1";

export { ShopifyAdapter } from "./adapter.js";
export type {
  ShopifyAdapterConfig,
  ShopifyDiscount,
  ShopifyDiscountType,
  ShopifyDiscountCode,
  ShopifyDiscountValue,
  ShopifyMoneyV2,
  ShopifyCustomerSelection,
  ShopifyCustomerGets,
  ShopifyCustomerBuys,
  ShopifyDiscountItems,
  ShopifyMinimumRequirement,
  ShopifyCombinesWith,
  ShopifyCountriesInShippingZones,
  ShopifyGraphQLResponse,
  ShopifyGraphQLError,
  ShopifyUserError,
} from "./types.js";
export {
  DISCOUNT_CODE_BASIC_CREATE,
  DISCOUNT_CODE_FREE_SHIPPING_CREATE,
  DISCOUNT_CODE_BXGY_CREATE,
  DISCOUNT_AUTOMATIC_BASIC_CREATE,
  DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE,
  DISCOUNT_AUTOMATIC_BXGY_CREATE,
  DISCOUNT_CODE_BASIC_UPDATE,
  DISCOUNT_CODE_FREE_SHIPPING_UPDATE,
  DISCOUNT_CODE_BXGY_UPDATE,
  DISCOUNT_AUTOMATIC_BASIC_UPDATE,
  DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE,
  DISCOUNT_AUTOMATIC_BXGY_UPDATE,
  DISCOUNT_CODE_DELETE,
  DISCOUNT_AUTOMATIC_DELETE,
  DISCOUNT_CODE_NODE_QUERY,
  DISCOUNT_AUTOMATIC_NODE_QUERY,
  DISCOUNT_NODES_LIST_QUERY,
} from "./queries.js";
