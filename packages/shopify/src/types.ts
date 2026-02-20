/**
 * Shopify-specific types for the DiscountKit Shopify adapter.
 *
 * These types represent Shopify's native GraphQL discount structures
 * and configuration options.
 */

/**
 * Configuration for creating a ShopifyAdapter instance.
 */
export interface ShopifyAdapterConfig {
  /** The Shopify store domain (e.g., "my-store.myshopify.com"). */
  shop: string;
  /** The Shopify Admin API access token. */
  accessToken: string;
  /** The Shopify Admin API version (e.g., "2024-10"). Defaults to "2024-10". */
  apiVersion?: string;
}

/**
 * A Shopify discount node as returned from the Admin GraphQL API.
 *
 * This is a normalized representation that covers all Shopify discount types:
 * DiscountCodeBasic, DiscountCodeFreeShipping, DiscountCodeBxgy,
 * DiscountAutomaticBasic, DiscountAutomaticFreeShipping, DiscountAutomaticBxgy.
 */
export interface ShopifyDiscount {
  /** The Shopify GID (e.g., "gid://shopify/DiscountCodeNode/123"). */
  id: string;
  /** The discount title. */
  title: string;
  /** Shopify status: ACTIVE, EXPIRED, SCHEDULED. */
  status: string;
  /** The type of discount. */
  discountType: ShopifyDiscountType;
  /** Whether this is an automatic discount (no code needed). */
  isAutomatic: boolean;
  /** The discount code(s), if applicable. */
  codes?: ShopifyDiscountCode[];
  /** The discount value configuration. */
  value?: ShopifyDiscountValue;
  /** Customer selection configuration. */
  customerSelection?: ShopifyCustomerSelection;
  /** Items the discount applies to (entitled items). */
  customerGets?: ShopifyCustomerGets;
  /** Items the customer must buy (for BXGY). */
  customerBuys?: ShopifyCustomerBuys;
  /** Minimum requirement for the discount. */
  minimumRequirement?: ShopifyMinimumRequirement;
  /** Maximum shipping price for free shipping discounts. */
  maximumShippingPrice?: ShopifyMoneyV2;
  /** Total usage limit. */
  usageLimit?: number;
  /** Whether the discount applies once per customer. */
  appliesOncePerCustomer?: boolean;
  /** Combination rules. */
  combinesWith?: ShopifyCombinesWith;
  /** When the discount becomes active. */
  startsAt?: string;
  /** When the discount expires. */
  endsAt?: string;
  /** Whether it applies to one-time purchases. */
  appliesOnOneTimePurchase?: boolean;
  /** Whether it applies to subscription purchases. */
  appliesOnSubscription?: boolean;
  /** Maximum recurring cycles for subscriptions. */
  recurringCycleLimit?: number;
  /** Countries in shipping zones (for free shipping discounts). */
  countriesInShippingZones?: ShopifyCountriesInShippingZones;
  /** Raw Shopify extension data. */
  rawExtensions?: Record<string, unknown>;
}

export type ShopifyDiscountType =
  | "percentage"
  | "fixed_amount"
  | "free_shipping"
  | "bxgy";

export interface ShopifyDiscountCode {
  code: string;
}

export interface ShopifyMoneyV2 {
  amount: string;
  currencyCode: string;
}

export type ShopifyDiscountValue =
  | { type: "percentage"; percentage: number }
  | { type: "fixed_amount"; amount: ShopifyMoneyV2; appliesOnEachItem?: boolean };

export interface ShopifyCustomerSelection {
  type: "all" | "segments" | "specific";
  ids?: string[];
}

export interface ShopifyCustomerGets {
  items: ShopifyDiscountItems;
  value:
    | { type: "percentage"; percentage: number }
    | { type: "fixed_amount"; amount: ShopifyMoneyV2 };
  quantity?: number;
}

export interface ShopifyCustomerBuys {
  items: ShopifyDiscountItems;
  quantity?: number;
}

export type ShopifyDiscountItems =
  | { type: "all" }
  | { type: "products"; productIds: string[] }
  | { type: "collections"; collectionIds: string[] }
  | { type: "variants"; variantIds: string[] };

export type ShopifyMinimumRequirement =
  | { type: "subtotal"; greaterThanOrEqualToSubtotal: ShopifyMoneyV2 }
  | { type: "quantity"; greaterThanOrEqualToQuantity: number };

export interface ShopifyCombinesWith {
  orderDiscounts: boolean;
  productDiscounts: boolean;
  shippingDiscounts: boolean;
}

export interface ShopifyCountriesInShippingZones {
  countryCodes: string[];
  includeRestOfWorld: boolean;
}

/**
 * Shape of a Shopify GraphQL response.
 */
export interface ShopifyGraphQLResponse<T = unknown> {
  data?: T;
  errors?: ShopifyGraphQLError[];
}

export interface ShopifyGraphQLError {
  message: string;
  locations?: Array<{ line: number; column: number }>;
  path?: string[];
  extensions?: Record<string, unknown>;
}

/**
 * User errors returned inside mutation responses.
 */
export interface ShopifyUserError {
  field?: string[];
  message: string;
  code?: string;
}
