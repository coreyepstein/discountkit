/**
 * Magento 2-specific types for the DiscountKit Magento adapter.
 *
 * These types represent Magento 2's REST API structures for sales rules
 * and coupon codes.
 */

/**
 * Configuration for creating a MagentoAdapter instance.
 */
export interface MagentoAdapterConfig {
  /** The Magento 2 store base URL (e.g., "https://magento.example.com"). */
  baseUrl: string;
  /** The Magento 2 admin REST API access token (Integration or Admin token). */
  accessToken: string;
}

/**
 * Magento 2 sales rule simple action type discriminator.
 *
 * @remarks
 * - `by_percent`: Percentage discount on qualifying items.
 * - `by_fixed`: Fixed amount discount per qualifying item.
 * - `cart_fixed`: Fixed amount discount on the entire cart.
 * - `buy_x_get_y`: Buy X items get Y items discounted.
 */
export type MagentoSimpleAction =
  | "by_percent"
  | "by_fixed"
  | "cart_fixed"
  | "buy_x_get_y";

/**
 * Magento 2 coupon type on a sales rule.
 *
 * @remarks
 * - `NO_COUPON` (0): Rule applies automatically without a coupon code.
 * - `SPECIFIC_COUPON` (1): Rule requires a specific coupon code.
 * - `AUTO` (2): Used internally — not typically set directly.
 */
export type MagentoCouponType = 0 | 1 | 2;

/**
 * A single node in Magento's condition tree.
 *
 * Magento uses a recursive tree of conditions for rule targeting.
 * Each condition has a type, attribute, operator, value, and optional children.
 */
export interface MagentoCondition {
  /** The condition model class (e.g., "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine"). */
  condition_type: string;
  /** The conditions array aggregator: "all" (AND) or "any" (OR). */
  aggregator_type?: string;
  /** The attribute to evaluate (e.g., "base_subtotal", "category_ids", "sku"). */
  attribute?: string;
  /** The comparison operator (e.g., "==", ">=", "()", "!()"). */
  operator?: string;
  /** The value to compare against. */
  value?: string;
  /** Whether the condition result should be true ("1") or false ("0"). */
  is_value_processed?: boolean;
  /** Child conditions in the tree. */
  conditions?: MagentoCondition[];
}

/**
 * A Magento 2 sales rule as returned from the REST API.
 *
 * @see https://developer.adobe.com/commerce/webapi/rest/quick-reference/sales-rules/
 */
export interface MagentoSalesRule {
  /** Numeric rule ID assigned by Magento. */
  rule_id?: number;

  /** The rule name/title. */
  name: string;

  /** Human-readable description of the rule. */
  description?: string;

  /** Whether the rule is currently active. */
  is_active: boolean;

  /**
   * The discount action type.
   */
  simple_action: MagentoSimpleAction;

  /**
   * The discount amount.
   * - For by_percent: the percentage value (e.g., 25 for 25%).
   * - For by_fixed/cart_fixed: the monetary amount.
   * - For buy_x_get_y: the discount amount on the "get" items.
   */
  discount_amount: number;

  /**
   * For buy_x_get_y: the quantity the customer must buy.
   * For other actions: typically 0.
   */
  discount_qty?: number;

  /**
   * For buy_x_get_y: the step (number of items to receive at discount).
   * For other actions: typically 0.
   */
  discount_step?: number;

  /**
   * Whether to apply the discount to the shipping amount.
   * Used for free shipping rules.
   */
  apply_to_shipping?: boolean;

  /**
   * Whether to stop processing subsequent rules after this one matches.
   * Maps to combinesWith in the universal model.
   */
  stop_rules_processing: boolean;

  /**
   * The coupon type:
   * - 0: NO_COUPON (auto-apply)
   * - 1: SPECIFIC_COUPON
   * - 2: AUTO
   */
  coupon_type: MagentoCouponType;

  /**
   * Whether auto-generation of coupon codes is enabled.
   * Only relevant when coupon_type is SPECIFIC_COUPON (1).
   */
  use_auto_generation: boolean;

  /** Maximum total number of times this rule can be used. 0 = unlimited. */
  uses_per_coupon: number;

  /** Maximum number of times a single customer can use this rule. 0 = unlimited. */
  uses_per_customer: number;

  /** ISO 8601 date string for when the rule becomes active. */
  from_date?: string | null;

  /** ISO 8601 date string for when the rule expires. */
  to_date?: string | null;

  /** Priority/sort order for the rule. Lower = higher priority. */
  sort_order: number;

  /** Website IDs this rule applies to. */
  website_ids: number[];

  /** Customer group IDs eligible for this rule. */
  customer_group_ids: number[];

  /**
   * The conditions tree for rule matching.
   * Encodes product targeting, category targeting, subtotal conditions, etc.
   */
  condition?: MagentoCondition;

  /**
   * The action conditions tree.
   * Used for product-level targeting (which items receive the discount).
   */
  action_condition?: MagentoCondition;

  /**
   * Store labels for the rule, keyed by store view ID.
   */
  store_labels?: Array<{ store_id: number; store_label: string }>;

  // --------------------------------------------------------------------------
  // Extension fields preserved for round-trip fidelity
  // --------------------------------------------------------------------------

  /**
   * Raw extension data preserved for lossless round-trip normalization.
   * Contains internal DiscountKit fields (_dk_*) and any Magento-specific
   * fields that don't map to universal atoms.
   */
  rawExtensions?: Record<string, unknown>;
}

/**
 * A Magento 2 coupon code as returned from the /rest/V1/coupons endpoint.
 */
export interface MagentoCoupon {
  /** Numeric coupon ID assigned by Magento. */
  coupon_id?: number;
  /** The coupon code string. */
  code: string;
  /** The sales rule ID this coupon belongs to. */
  rule_id: number;
  /** Number of times this coupon has been used. */
  usage_limit?: number;
  /** Number of times this coupon has been used per customer. */
  usage_per_customer?: number;
  /** Whether this coupon is the primary coupon for the rule. */
  is_primary?: boolean;
  /** The type of coupon (1 = auto-generated, 0 = manual). */
  type?: number;
}

/**
 * Shape of a Magento 2 REST API error response.
 */
export interface MagentoApiError {
  message: string;
  parameters?: unknown[];
  trace?: string;
}

/**
 * Search criteria response wrapper for Magento 2 REST API list endpoints.
 */
export interface MagentoSearchResponse<T> {
  items: T[];
  search_criteria: Record<string, unknown>;
  total_count: number;
}
