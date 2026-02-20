/**
 * BigCommerce-specific types for the DiscountKit BigCommerce adapter.
 *
 * These types represent BigCommerce's REST v2 Coupons API structures
 * and configuration options.
 */

/**
 * Configuration for creating a BigCommerceAdapter instance.
 */
export interface BigCommerceAdapterConfig {
  /** The BigCommerce store hash (e.g., "abc123"). */
  storeHash: string;
  /** The BigCommerce API access token. */
  accessToken: string;
  /** The BigCommerce API version path segment (e.g., "v2"). Defaults to "v2". */
  apiVersion?: string;
}

/**
 * BigCommerce coupon type discriminator.
 *
 * @remarks
 * - `percentage_discount`: Percentage off the order/products.
 * - `per_item_discount`: Fixed amount off each qualifying item.
 * - `per_total_discount`: Fixed amount off the order total.
 * - `shipping_discount`: Fixed amount off shipping.
 * - `free_shipping`: Free shipping on the order.
 * - `promotion`: Promotional coupon (used for complex deals).
 */
export type BigCommerceCouponType =
  | "percentage_discount"
  | "per_item_discount"
  | "per_total_discount"
  | "shipping_discount"
  | "free_shipping"
  | "promotion";

/**
 * BigCommerce product/category targeting.
 *
 * @remarks
 * - `entity` determines whether `ids` refer to products or categories.
 * - `ids` of `[0]` is a BigCommerce quirk meaning "all items."
 */
export interface BigCommerceAppliesTo {
  /** Whether targeting products or categories. */
  entity: "products" | "categories";
  /**
   * Array of product or category IDs.
   * A single-element array `[0]` means "all items" (BigCommerce quirk).
   */
  ids: number[];
}

/**
 * A BigCommerce coupon as returned from the REST v2 Coupons API.
 *
 * @see https://developer.bigcommerce.com/docs/rest-management/marketing/coupons
 */
export interface BigCommerceCoupon {
  /** Numeric coupon ID assigned by BigCommerce. */
  id: number;
  /** The coupon name/title. */
  name: string;
  /** The coupon type. */
  type: BigCommerceCouponType;
  /**
   * The discount amount.
   * - For percentage: the percentage value (e.g., 25 for 25%).
   * - For per_item/per_total: the monetary amount.
   * - For shipping_discount: the shipping discount amount.
   * - For free_shipping/promotion: typically 0 or irrelevant.
   */
  amount: string;
  /**
   * Minimum purchase subtotal required to use the coupon.
   * "0.0000" means no minimum.
   */
  min_purchase: string;
  /**
   * RFC 2822 formatted expiration date, or empty string if no expiry.
   *
   * @remarks BigCommerce uses RFC 2822 dates (e.g., "Tue, 31 Dec 2024 23:59:59 +0000").
   */
  expires: string;
  /** Whether the coupon is currently enabled. */
  enabled: boolean;
  /** The coupon code that customers enter. */
  code: string;
  /** Which products or categories the coupon applies to. */
  applies_to: BigCommerceAppliesTo;
  /** Maximum total number of times this coupon can be used. 0 = unlimited. */
  max_uses: number;
  /** Maximum number of times a single customer can use this coupon. 0 = unlimited. */
  max_uses_per_customer: number;
  /** Number of times the coupon has been used. Read-only. */
  num_uses?: number;
  /**
   * ISO 8601 date when the coupon was created. Read-only.
   *
   * @remarks BigCommerce returns this as RFC 2822 in responses.
   */
  date_created?: string;

  // --------------------------------------------------------------------------
  // Extension fields preserved for round-trip fidelity
  // --------------------------------------------------------------------------

  /**
   * Raw extension data preserved for lossless round-trip normalization.
   * Contains internal DiscountKit fields (_dk_*) and any BigCommerce-specific
   * fields that don't map to universal atoms.
   */
  rawExtensions?: Record<string, unknown>;
}

/**
 * Shape of a BigCommerce REST API error response.
 */
export interface BigCommerceApiError {
  status: number;
  title?: string;
  detail?: string;
  errors?: Record<string, string>;
}

/**
 * Shape of a BigCommerce REST v2 list response.
 */
export interface BigCommerceListResponse<T> {
  data?: T[];
  meta?: {
    pagination?: {
      total?: number;
      count?: number;
      per_page?: number;
      current_page?: number;
      total_pages?: number;
    };
  };
}
