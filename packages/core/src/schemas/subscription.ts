import { z } from "zod";

/**
 * Subscription purchase applicability configuration.
 *
 * Controls whether a discount applies to one-time purchases, subscription orders, or both,
 * and for how many recurring cycles.
 *
 * @remarks
 * Shopify: native subscription discount support via `appliesOnOneTimePurchase`, `appliesOnSubscription`,
 *          and `recurringCycleLimit` on discount mutations.
 * BigCommerce: no native subscription discount support (warning generated).
 * WooCommerce: requires WooCommerce Subscriptions extension (warning if not present).
 * Magento: no native subscription support (warning generated).
 */
export const SubscriptionSchema = z.object({
  /**
   * Whether the discount applies to one-time (non-subscription) purchases.
   *
   * @remarks
   * Shopify: `appliesOnOneTimePurchase`.
   * BigCommerce/WooCommerce/Magento: always true (subscriptions not natively supported).
   */
  appliesOnOneTimePurchase: z.boolean(),
  /**
   * Whether the discount applies to subscription purchases.
   *
   * @remarks
   * Shopify: `appliesOnSubscription`.
   * BigCommerce/Magento: not supported — generates validation warning.
   * WooCommerce: requires Subscriptions extension.
   */
  appliesOnSubscription: z.boolean(),
  /**
   * Maximum number of recurring subscription cycles the discount applies to.
   * Omit for unlimited recurring application.
   *
   * @remarks
   * Shopify: `recurringCycleLimit`.
   * BigCommerce/WooCommerce/Magento: not supported.
   */
  recurringCycleLimit: z.number().int().positive().optional(),
});

/** TypeScript type inferred from {@link SubscriptionSchema}. */
export type Subscription = z.infer<typeof SubscriptionSchema>;
