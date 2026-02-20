import { z } from "zod";

/**
 * Discount code configuration.
 *
 * Determines how the discount is applied: via a static code, dynamically generated codes,
 * or automatically at checkout.
 *
 * @remarks
 * Shopify: supports all three types natively (discountCode* vs discountAutomatic*).
 * BigCommerce: static codes only (`code` field on coupon). No dynamic or auto-apply.
 * WooCommerce: static codes only (`code` field). No dynamic or auto-apply.
 * Magento: static (`SPECIFIC_COUPON`), dynamic (`use_auto_generation`), auto-apply (`NO_COUPON`).
 */
export const CodeSchema = z.object({
  /**
   * How the discount code is generated and applied.
   *
   * - `static`: A manually set, fixed code (e.g., "SAVE20").
   * - `dynamic`: Codes are auto-generated from a prefix pattern.
   * - `auto_apply`: No code needed — discount applies automatically at checkout.
   *
   * @remarks
   * Shopify: `static`/`dynamic` → `discountCodeBasicCreate`, `auto_apply` → `discountAutomaticBasicCreate`.
   * BigCommerce: only `static` supported. `dynamic`/`auto_apply` generate validation warnings.
   * WooCommerce: only `static` supported.
   * Magento: `static` → `SPECIFIC_COUPON`, `dynamic` → `use_auto_generation: true`, `auto_apply` → `NO_COUPON`.
   */
  type: z.enum(["static", "dynamic", "auto_apply"]),
  /**
   * The discount code string. Required for `static` type.
   * For `dynamic`, this may be populated after generation.
   * For `auto_apply`, this should be omitted.
   *
   * @remarks Shopify: `code`. BigCommerce: `code`. WooCommerce: `code`. Magento: `code`.
   */
  code: z.string().optional(),
  /**
   * Prefix for dynamically generated codes (e.g., "SUMMER-" → "SUMMER-A1B2C3").
   * Only relevant for `dynamic` type.
   *
   * @remarks
   * Shopify: code generation patterns.
   * Magento: `coupon_code_prefix` with `use_auto_generation: true`.
   * BigCommerce/WooCommerce: not supported.
   */
  prefix: z.string().optional(),
});

/** TypeScript type inferred from {@link CodeSchema}. */
export type Code = z.infer<typeof CodeSchema>;
