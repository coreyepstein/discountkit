import { z } from "zod";

/**
 * Minimum subtotal condition.
 *
 * Requires the order subtotal to meet a minimum amount before the discount applies.
 *
 * @remarks
 * Shopify: `minimumRequirement.subtotal`.
 * BigCommerce: `min_purchase`.
 * WooCommerce: `minimum_amount`.
 * Magento: condition tree with `base_subtotal` attribute.
 */
export const MinimumSubtotalConditionSchema = z.object({
  /** Discriminator for condition type. */
  type: z.literal("minimum_subtotal"),
  /**
   * Minimum order subtotal amount required.
   *
   * @remarks Supported by all platforms.
   */
  amount: z.number().nonnegative(),
  /**
   * ISO 4217 currency code for the subtotal threshold.
   *
   * @remarks Shopify requires currency for multi-currency.
   * Other platforms use store default currency.
   */
  currency: z.string().min(3).max(3),
});

/**
 * Minimum quantity condition.
 *
 * Requires a minimum number of qualifying items in the cart.
 *
 * @remarks
 * Shopify: `minimumRequirement.quantity`.
 * BigCommerce: `min_purchase_qty` (limited support).
 * WooCommerce: `minimum_quantity` (via extensions).
 * Magento: condition tree with `qty` attribute.
 */
export const MinimumQuantityConditionSchema = z.object({
  /** Discriminator for condition type. */
  type: z.literal("minimum_quantity"),
  /**
   * Minimum number of items required.
   *
   * @remarks Supported by all platforms with varying granularity.
   */
  quantity: z.number().int().positive(),
});

/**
 * Customer eligibility condition.
 *
 * Restricts which customers can use the discount.
 *
 * @remarks
 * Shopify: `customerSelection` (all, segments, specific customers).
 * BigCommerce: `restricted_to.customer_groups`.
 * WooCommerce: `email_restrictions` array.
 * Magento: `customer_group_ids` on sales rule.
 */
export const CustomerEligibilityConditionSchema = z.object({
  /** Discriminator for condition type. */
  type: z.literal("customer_eligibility"),
  /**
   * Eligibility mode determining how customers qualify.
   *
   * - `all`: Any customer can use this discount.
   * - `segments`: Only customers in specified segments/groups.
   * - `specific`: Only specific individual customers.
   *
   * @remarks
   * Shopify: maps directly to `customerSelection.value`.
   * BigCommerce: `all` omits restriction; `segments` uses customer groups.
   * WooCommerce: `specific` maps to `email_restrictions`.
   * Magento: `segments` maps to `customer_group_ids`.
   */
  eligibility: z.enum(["all", "segments", "specific"]),
  /**
   * Segment/group IDs or customer identifiers qualifying for the discount.
   * Required when eligibility is `segments` or `specific`.
   *
   * @remarks
   * Shopify: segment GIDs or customer GIDs.
   * BigCommerce: customer group IDs.
   * WooCommerce: customer emails.
   * Magento: customer group IDs.
   */
  ids: z.array(z.string()).optional(),
});

/**
 * Country restriction condition.
 *
 * Restricts the discount to specific countries or excludes specific countries.
 *
 * @remarks
 * Shopify: `countriesInShippingZones` on shipping discounts.
 * BigCommerce: limited — use shipping zone restrictions.
 * WooCommerce: not natively supported (requires extension).
 * Magento: condition tree with `country_id` attribute.
 */
export const CountryRestrictionConditionSchema = z.object({
  /** Discriminator for condition type. */
  type: z.literal("country_restriction"),
  /**
   * Whether the listed countries are included or excluded.
   *
   * - `include`: Only listed countries qualify.
   * - `exclude`: All countries except listed ones qualify.
   *
   * @remarks
   * Shopify: `include` for `countriesInShippingZones.includeRestOfWorld=false`.
   * Magento: `include`/`exclude` maps to condition operator.
   */
  mode: z.enum(["include", "exclude"]),
  /**
   * ISO 3166-1 alpha-2 country codes (e.g., "US", "GB", "DE").
   *
   * @remarks All platforms that support country restrictions use ISO country codes.
   */
  countries: z.array(z.string().length(2)).min(1),
});

/**
 * Discriminated union of all discount condition types.
 *
 * Conditions are prerequisites that must be met before a discount applies.
 * An incentive can have multiple conditions (all must be satisfied).
 */
export const ConditionSchema = z.discriminatedUnion("type", [
  MinimumSubtotalConditionSchema,
  MinimumQuantityConditionSchema,
  CustomerEligibilityConditionSchema,
  CountryRestrictionConditionSchema,
]);

/** TypeScript type inferred from {@link ConditionSchema}. */
export type Condition = z.infer<typeof ConditionSchema>;
/** TypeScript type inferred from {@link MinimumSubtotalConditionSchema}. */
export type MinimumSubtotalCondition = z.infer<
  typeof MinimumSubtotalConditionSchema
>;
/** TypeScript type inferred from {@link MinimumQuantityConditionSchema}. */
export type MinimumQuantityCondition = z.infer<
  typeof MinimumQuantityConditionSchema
>;
/** TypeScript type inferred from {@link CustomerEligibilityConditionSchema}. */
export type CustomerEligibilityCondition = z.infer<
  typeof CustomerEligibilityConditionSchema
>;
/** TypeScript type inferred from {@link CountryRestrictionConditionSchema}. */
export type CountryRestrictionCondition = z.infer<
  typeof CountryRestrictionConditionSchema
>;
