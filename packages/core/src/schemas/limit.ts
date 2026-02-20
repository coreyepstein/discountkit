import { z } from "zod";

/**
 * Combination rules specifying which other discount types this discount can combine with.
 *
 * @remarks
 * Shopify: native `combinesWith` object on discount mutations.
 * BigCommerce: `can_be_used_with_other_promotions` (single boolean).
 * WooCommerce: `individual_use` (single boolean — inverted logic: true = cannot combine).
 * Magento: `stop_rules_processing` (stops evaluating further rules if true).
 */
export const CombinesWithSchema = z.object({
  /**
   * Whether this discount can combine with other order-level discounts.
   *
   * @remarks
   * Shopify: `combinesWith.orderDiscounts`.
   * BigCommerce/WooCommerce/Magento: mapped to single combine boolean.
   */
  orderDiscounts: z.boolean(),
  /**
   * Whether this discount can combine with other product-level discounts.
   *
   * @remarks
   * Shopify: `combinesWith.productDiscounts`.
   * BigCommerce/WooCommerce/Magento: mapped to single combine boolean.
   */
  productDiscounts: z.boolean(),
  /**
   * Whether this discount can combine with shipping discounts.
   *
   * @remarks
   * Shopify: `combinesWith.shippingDiscounts`.
   * BigCommerce/WooCommerce/Magento: mapped to single combine boolean.
   */
  shippingDiscounts: z.boolean(),
});

/**
 * Usage limit configuration for a discount.
 *
 * Controls how many times the discount can be used overall and per customer.
 *
 * @remarks
 * All platforms support some form of usage limits.
 */
export const LimitSchema = z.object({
  /**
   * Maximum total number of times this discount can be used across all customers.
   * Omit for unlimited uses.
   *
   * @remarks
   * Shopify: `usageLimit`.
   * BigCommerce: `max_uses`.
   * WooCommerce: `usage_limit`.
   * Magento: `uses_per_coupon`.
   */
  totalUses: z.number().int().positive().optional(),
  /**
   * Maximum number of times a single customer can use this discount.
   * Omit for unlimited uses per customer.
   *
   * @remarks
   * Shopify: `usesPerOrderLimit` or `recurringCycleLimit`.
   * BigCommerce: `max_uses_per_customer`.
   * WooCommerce: `usage_limit_per_user`.
   * Magento: `uses_per_customer`.
   */
  usesPerCustomer: z.number().int().positive().optional(),
  /**
   * Which other discount types this discount can be combined with.
   *
   * @remarks
   * Shopify: granular per-type `combinesWith`.
   * BigCommerce: `can_be_used_with_other_promotions` (all-or-nothing).
   * WooCommerce: `individual_use` (inverted boolean — true = cannot combine).
   * Magento: `stop_rules_processing` (stops evaluating further rules).
   */
  combinesWith: CombinesWithSchema.optional(),
});

/** TypeScript type inferred from {@link LimitSchema}. */
export type Limit = z.infer<typeof LimitSchema>;
/** TypeScript type inferred from {@link CombinesWithSchema}. */
export type CombinesWith = z.infer<typeof CombinesWithSchema>;
