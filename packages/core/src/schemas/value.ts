import { z } from "zod";

/**
 * Percentage discount value.
 *
 * Expressed as a decimal between 0 and 1 (e.g., 0.25 = 25% off).
 *
 * @remarks
 * Supported by: Shopify, BigCommerce, WooCommerce, Magento.
 */
export const PercentageValueSchema = z.object({
  /** Discriminator for value type. */
  type: z.literal("percentage"),
  /**
   * Discount percentage expressed as a decimal (0–1).
   * For example, 0.25 represents a 25% discount.
   *
   * @remarks Supported by all platforms.
   */
  percentage: z.number().min(0).max(1),
});

/**
 * Fixed amount discount value.
 *
 * A flat monetary discount subtracted from the order or item price.
 *
 * @remarks
 * Supported by: Shopify, BigCommerce, WooCommerce, Magento.
 */
export const FixedAmountValueSchema = z.object({
  /** Discriminator for value type. */
  type: z.literal("fixed_amount"),
  /**
   * The monetary amount to discount.
   *
   * @remarks Supported by all platforms. Must be positive.
   */
  amount: z.number().positive(),
  /**
   * ISO 4217 currency code (e.g., "USD", "EUR").
   *
   * @remarks Shopify requires this for multi-currency stores.
   * BigCommerce uses store default if not specified.
   */
  currency: z.string().min(3).max(3),
  /**
   * Whether the discount applies to each qualifying item individually,
   * rather than to the order total.
   *
   * @remarks
   * Shopify: maps to `appliesOnEachItem`.
   * BigCommerce: maps to `per_item_discount` vs `per_total_discount` coupon type.
   * WooCommerce: maps to `fixed_product` vs `fixed_cart`.
   * Magento: maps to `by_fixed` (per item) vs `cart_fixed` (per order).
   */
  appliesOnEachItem: z.boolean().optional(),
});

/**
 * Buy X Get Y value configuration.
 *
 * @remarks
 * Supported by: Shopify (native BXGY discount type), Magento (buy_x_get_y rule).
 * BigCommerce: NOT supported (use `promotion` type workaround).
 * WooCommerce: NOT natively supported.
 */
export const BxgyCustomerBuysSchema = z.object({
  /**
   * Quantity the customer must purchase.
   *
   * @remarks Shopify: `customerBuys.quantity`. Magento: `discount_qty`.
   */
  quantity: z.number().int().positive(),
  /**
   * Product or collection IDs the customer must buy from.
   * An empty array means "any product."
   *
   * @remarks Shopify: `customerBuys.items`. Magento: condition tree product IDs.
   */
  items: z.array(z.string()).optional(),
});

/**
 * Configuration for what the customer gets in a BXGY deal.
 */
export const BxgyCustomerGetsSchema = z.object({
  /**
   * Quantity the customer receives at a discount.
   *
   * @remarks Shopify: `customerGets.quantity`. Magento: `discount_step`.
   */
  quantity: z.number().int().positive(),
  /**
   * Product or collection IDs for the discounted items.
   * An empty array means "same as buy items."
   *
   * @remarks Shopify: `customerGets.items`. Magento: uses action conditions.
   */
  items: z.array(z.string()).optional(),
  /**
   * Discount applied to the "get" items.
   * Can be a percentage (e.g., 1.0 = free) or a fixed amount off.
   *
   * @remarks Shopify: `customerGets.value`. Magento: `discount_amount`.
   */
  discountValue: z.union([
    z.object({
      /** Percentage off the "get" items (0–1, where 1.0 = free). */
      type: z.literal("percentage"),
      percentage: z.number().min(0).max(1),
    }),
    z.object({
      /** Fixed amount off the "get" items. */
      type: z.literal("fixed_amount"),
      amount: z.number().positive(),
      currency: z.string().min(3).max(3),
    }),
  ]),
});

/**
 * Buy X Get Y discount value.
 */
export const BxgyValueSchema = z.object({
  /** Discriminator for value type. */
  type: z.literal("bxgy"),
  /**
   * What the customer must buy to qualify.
   *
   * @remarks Shopify: `customerBuys`. Magento: condition tree.
   */
  customerBuys: BxgyCustomerBuysSchema,
  /**
   * What the customer gets at a discount.
   *
   * @remarks Shopify: `customerGets`. Magento: action conditions.
   */
  customerGets: BxgyCustomerGetsSchema,
});

/**
 * Free shipping discount value.
 *
 * @remarks
 * Supported by: Shopify (native free shipping discount), BigCommerce (shipping_discount/free_shipping coupon type),
 * WooCommerce (free_shipping boolean on coupon). Magento: requires separate cart rule with free shipping action.
 */
export const FreeShippingValueSchema = z.object({
  /** Discriminator for value type. */
  type: z.literal("free_shipping"),
  /**
   * Maximum shipping price that qualifies for free shipping.
   * If omitted, all shipping methods are free.
   *
   * @remarks
   * Shopify: `maximumShippingPrice`. Other platforms may not support a cap.
   */
  maxShippingPrice: z
    .object({
      /** Maximum shipping amount. */
      amount: z.number().nonnegative(),
      /** ISO 4217 currency code. */
      currency: z.string().min(3).max(3),
    })
    .optional(),
});

/**
 * Discriminated union of all discount value types.
 *
 * Uses `type` as the discriminator field to determine which value shape applies.
 */
export const ValueSchema = z.discriminatedUnion("type", [
  PercentageValueSchema,
  FixedAmountValueSchema,
  FreeShippingValueSchema,
  BxgyValueSchema,
]);

/** TypeScript type inferred from {@link ValueSchema}. */
export type Value = z.infer<typeof ValueSchema>;
/** TypeScript type inferred from {@link PercentageValueSchema}. */
export type PercentageValue = z.infer<typeof PercentageValueSchema>;
/** TypeScript type inferred from {@link FixedAmountValueSchema}. */
export type FixedAmountValue = z.infer<typeof FixedAmountValueSchema>;
/** TypeScript type inferred from {@link FreeShippingValueSchema}. */
export type FreeShippingValue = z.infer<typeof FreeShippingValueSchema>;
/** TypeScript type inferred from {@link BxgyValueSchema}. */
export type BxgyValue = z.infer<typeof BxgyValueSchema>;
