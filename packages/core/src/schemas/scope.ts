import { z } from "zod";

/**
 * Scope targeting all products/collections.
 *
 * @remarks
 * Supported by all platforms. The discount applies universally.
 */
export const AllScopeSchema = z.object({
  /** Discriminator for scope type. */
  type: z.literal("all"),
});

/**
 * Scope targeting specific products by ID, with optional exclusions.
 *
 * @remarks
 * Shopify: maps to `customerSelection.products` or `entitled_product_ids`.
 * BigCommerce: maps to `applies_to.entity: "products"`.
 * WooCommerce: maps to `product_ids` / `excluded_product_ids`.
 * Magento: maps to condition tree with product ID attributes.
 */
export const ProductsScopeSchema = z.object({
  /** Discriminator for scope type. */
  type: z.literal("products"),
  /**
   * Product IDs to include. Platform-specific format (Shopify GIDs, BigCommerce numeric, etc.).
   *
   * @remarks All platforms support product-level targeting.
   */
  ids: z.array(z.string()).min(1),
  /**
   * Product IDs to exclude from the discount.
   *
   * @remarks
   * WooCommerce: native `excluded_product_ids`.
   * Shopify: requires filtering in application logic.
   * BigCommerce: not natively supported — use separate coupon.
   * Magento: uses negated condition in condition tree.
   */
  excluded: z.array(z.string()).optional(),
});

/**
 * Scope targeting specific collections/categories by ID, with optional exclusions.
 *
 * @remarks
 * Shopify: maps to `customerSelection.collections` or `entitled_collection_ids`.
 * BigCommerce: maps to `applies_to.entity: "categories"`.
 * WooCommerce: maps to `product_categories` / `excluded_product_categories`.
 * Magento: maps to condition tree with category ID attributes.
 */
export const CollectionsScopeSchema = z.object({
  /** Discriminator for scope type. */
  type: z.literal("collections"),
  /**
   * Collection/category IDs to include.
   *
   * @remarks All platforms support collection/category-level targeting.
   */
  ids: z.array(z.string()).min(1),
  /**
   * Collection/category IDs to exclude from the discount.
   *
   * @remarks
   * WooCommerce: native `excluded_product_categories`.
   * Shopify: requires filtering in application logic.
   * BigCommerce: not natively supported.
   * Magento: uses negated condition in condition tree.
   */
  excluded: z.array(z.string()).optional(),
});

/**
 * Scope targeting specific product variants by ID.
 *
 * @remarks
 * Shopify: maps to variant GIDs in entitled items.
 * BigCommerce: uses SKU-level targeting (limited support).
 * WooCommerce: limited variant support via product variation IDs.
 * Magento: uses configurable product child SKUs in condition tree.
 */
export const VariantsScopeSchema = z.object({
  /** Discriminator for scope type. */
  type: z.literal("variants"),
  /**
   * Variant IDs to target. Format is platform-specific.
   *
   * @remarks
   * Shopify: variant GIDs. BigCommerce: variant IDs.
   * WooCommerce: variation IDs. Magento: child SKUs.
   */
  ids: z.array(z.string()).min(1),
});

/**
 * Discriminated union of all discount scope types.
 *
 * Determines which products, collections, or variants a discount applies to.
 */
export const ScopeSchema = z.discriminatedUnion("type", [
  AllScopeSchema,
  ProductsScopeSchema,
  CollectionsScopeSchema,
  VariantsScopeSchema,
]);

/** TypeScript type inferred from {@link ScopeSchema}. */
export type Scope = z.infer<typeof ScopeSchema>;
/** TypeScript type inferred from {@link AllScopeSchema}. */
export type AllScope = z.infer<typeof AllScopeSchema>;
/** TypeScript type inferred from {@link ProductsScopeSchema}. */
export type ProductsScope = z.infer<typeof ProductsScopeSchema>;
/** TypeScript type inferred from {@link CollectionsScopeSchema}. */
export type CollectionsScope = z.infer<typeof CollectionsScopeSchema>;
/** TypeScript type inferred from {@link VariantsScopeSchema}. */
export type VariantsScope = z.infer<typeof VariantsScopeSchema>;
