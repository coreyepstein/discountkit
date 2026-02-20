/**
 * WooCommerce-specific types for the DiscountKit WooCommerce adapter.
 *
 * These types represent WooCommerce's REST v3 Coupons API structures
 * and configuration options.
 */

/**
 * Configuration for creating a WooCommerceAdapter instance.
 */
export interface WooCommerceAdapterConfig {
  /** The WooCommerce store URL (e.g., "https://mystore.com"). */
  url: string;
  /** The WooCommerce REST API consumer key. */
  consumerKey: string;
  /** The WooCommerce REST API consumer secret. */
  consumerSecret: string;
  /** The WooCommerce REST API version (e.g., "wc/v3"). Defaults to "wc/v3". */
  version?: string;
}

/**
 * WooCommerce coupon discount type discriminator.
 *
 * @remarks
 * - `percent`: Percentage off the cart or qualifying products.
 * - `fixed_cart`: Fixed amount off the entire cart total.
 * - `fixed_product`: Fixed amount off each qualifying product.
 */
export type WooCouponType = "percent" | "fixed_cart" | "fixed_product";

/**
 * A WooCommerce coupon as returned from the REST v3 Coupons API.
 *
 * @see https://woocommerce.github.io/woocommerce-rest-api-docs/#coupons
 */
export interface WooCoupon {
  /** Numeric coupon ID assigned by WooCommerce (WordPress post ID). */
  id: number;

  /** The coupon code that customers enter at checkout. */
  code: string;

  /**
   * The coupon amount (percentage or fixed amount).
   * - For percent: the percentage value as a string (e.g., "25" for 25%).
   * - For fixed_cart/fixed_product: the monetary amount as a string.
   */
  amount: string;

  /** The coupon discount type. */
  discount_type: WooCouponType;

  /** Human-readable description of the coupon. */
  description: string;

  /**
   * ISO 8601 date string for when the coupon was created. Read-only.
   */
  date_created?: string;

  /**
   * ISO 8601 date string for when the coupon was last modified. Read-only.
   */
  date_modified?: string;

  /**
   * ISO 8601 date string for when the coupon expires, or null if no expiry.
   */
  date_expires?: string | null;

  /**
   * Maximum total number of times this coupon can be used. Null means unlimited.
   */
  usage_limit?: number | null;

  /**
   * Maximum number of times an individual customer can use the coupon. Null means unlimited.
   */
  usage_limit_per_user?: number | null;

  /**
   * Maximum number of individual items this coupon can be applied to
   * when using product-level discounts. Null means all qualifying items.
   *
   * @remarks WooCommerce extension field, not present in all platforms.
   */
  limit_usage_to_x_items?: number | null;

  /** Number of times the coupon has been used. Read-only. */
  usage_count?: number;

  /**
   * If true, the coupon can only be used alone, not in conjunction
   * with other coupons.
   *
   * @remarks
   * This is a binary toggle, unlike Shopify's per-type combine granularity.
   * `true` = cannot combine, `false` = can combine.
   */
  individual_use: boolean;

  /** Array of product IDs the coupon can be used with. Empty = all products. */
  product_ids: number[];

  /** Array of product IDs explicitly excluded from this coupon. */
  excluded_product_ids: number[];

  /** Array of category IDs the coupon applies to. Empty = all categories. */
  product_categories: number[];

  /** Array of category IDs excluded from this coupon. */
  excluded_product_categories: number[];

  /**
   * If true, this coupon will not apply to items already on sale.
   *
   * @remarks WooCommerce extension field.
   */
  exclude_sale_items: boolean;

  /**
   * Minimum order amount required for the coupon to be applied.
   * Empty string or "0" means no minimum.
   */
  minimum_amount: string;

  /**
   * Maximum order amount allowed for the coupon to be applied.
   * Empty string or "0" means no maximum.
   *
   * @remarks WooCommerce extension field.
   */
  maximum_amount: string;

  /**
   * List of customer email addresses this coupon is restricted to.
   * Empty array means no restriction (all customers).
   *
   * @remarks Maps to customer_eligibility condition in universal model.
   */
  email_restrictions: string[];

  /**
   * If true, this coupon grants free shipping.
   * Can be combined with other discount types.
   */
  free_shipping: boolean;

  // --------------------------------------------------------------------------
  // Extension fields preserved for round-trip fidelity
  // --------------------------------------------------------------------------

  /**
   * Raw extension data preserved for lossless round-trip normalization.
   * Contains internal DiscountKit fields (_dk_*) and any WooCommerce-specific
   * fields that don't map to universal atoms.
   */
  rawExtensions?: Record<string, unknown>;
}

/**
 * Shape of a WooCommerce REST API error response.
 */
export interface WooCommerceApiError {
  code: string;
  message: string;
  data?: {
    status: number;
  };
}
