import type {
  PlatformAdapter,
  PlatformResult,
  ListFilters,
  ValidationResult,
  Incentive,
  Value,
  Scope,
  Condition,
  Warning,
  ValidationIssue,
} from "@discountkit/core";
import { PlatformError } from "@discountkit/core";
import type {
  WooCommerceAdapterConfig,
  WooCoupon,
  WooCouponType,
} from "./types.js";

const DEFAULT_API_VERSION = "wc/v3";

/**
 * WooCommerce REST v3 Coupons adapter for DiscountKit.
 *
 * Implements the {@link PlatformAdapter} interface to provide full CRUD operations
 * and bidirectional normalization between WooCommerce's REST v3 Coupon types and the
 * universal {@link Incentive} model.
 *
 * @remarks
 * Uses raw `fetch` for REST calls -- no WooCommerce SDK dependency.
 * Authentication uses Basic Auth with consumer key/secret.
 *
 * Maps the 3 WooCommerce coupon types + free_shipping boolean to the universal model:
 * - `percent` -> percentage value
 * - `fixed_cart` -> fixed_amount with appliesOnEachItem=false
 * - `fixed_product` -> fixed_amount with appliesOnEachItem=true
 * - `free_shipping: true` -> free_shipping value (can combine with above types)
 *
 * WooCommerce quirks handled:
 * - `individual_use` is a single boolean (inverted: true = cannot combine)
 * - `email_restrictions` maps to customer eligibility conditions
 * - `excluded_product_categories` for category exclusions
 * - `exclude_sale_items`, `limit_usage_to_x_items`, `maximum_amount` are
 *   WooCommerce-specific extension fields
 *
 * @example
 * ```ts
 * const adapter = new WooCommerceAdapter({
 *   url: "https://mystore.com",
 *   consumerKey: "ck_xxx",
 *   consumerSecret: "cs_xxx",
 * });
 *
 * const result = await adapter.create(incentive);
 * ```
 */
export class WooCommerceAdapter implements PlatformAdapter<WooCoupon> {
  readonly platform = "woocommerce";

  private readonly url: string;
  private readonly consumerKey: string;
  private readonly consumerSecret: string;
  private readonly apiVersion: string;

  /** Overridable fetch for testing. */
  public fetchFn: typeof fetch = globalThis.fetch;

  constructor(config: WooCommerceAdapterConfig) {
    // Ensure no trailing slash on URL
    this.url = config.url.replace(/\/+$/, "");
    this.consumerKey = config.consumerKey;
    this.consumerSecret = config.consumerSecret;
    this.apiVersion = config.version ?? DEFAULT_API_VERSION;
  }

  // ---------------------------------------------------------------------------
  // REST transport
  // ---------------------------------------------------------------------------

  private get baseUrl(): string {
    return `${this.url}/wp-json/${this.apiVersion}/coupons`;
  }

  private get authHeader(): string {
    const credentials = `${this.consumerKey}:${this.consumerSecret}`;
    return `Basic ${btoa(credentials)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const url = path ? `${this.baseUrl}/${path}` : this.baseUrl;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: this.authHeader,
    };

    const response = await this.fetchFn(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let errorMessage = `WooCommerce API returned ${response.status}: ${response.statusText}`;
      try {
        const errorBody = (await response.json()) as Record<string, unknown>;
        if (errorBody["message"]) {
          errorMessage = `${errorMessage} - ${errorBody["message"] as string}`;
        }
      } catch {
        // Ignore JSON parse errors for error responses
      }
      throw new PlatformError(
        errorMessage,
        "woocommerce",
        response.status,
      );
    }

    // DELETE returns 200 with the deleted object in WooCommerce
    if (method === "DELETE") {
      return (await response.json()) as T;
    }

    return (await response.json()) as T;
  }

  // ---------------------------------------------------------------------------
  // CRUD operations
  // ---------------------------------------------------------------------------

  async create(incentive: Incentive): Promise<PlatformResult<WooCoupon>> {
    try {
      const couponData = this.fromNormalized(incentive);

      // Remove read-only and internal fields before sending to API
      const {
        id: _id,
        usage_count: _usageCount,
        date_created: _dateCreated,
        date_modified: _dateModified,
        rawExtensions: _rawExt,
        ...apiPayload
      } = couponData;

      const result = await this.request<WooCoupon>("POST", "", apiPayload);

      // Reconstruct the full coupon with rawExtensions for round-trip fidelity
      const fullCoupon = { ...result, rawExtensions: couponData.rawExtensions };

      return { success: true, data: fullCoupon };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "woocommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async read(id: string): Promise<PlatformResult<WooCoupon>> {
    try {
      const result = await this.request<WooCoupon>("GET", id);

      if (!result) {
        return {
          success: false,
          error: new PlatformError(
            `Coupon ${id} not found`,
            "woocommerce",
            404,
          ),
        };
      }

      return { success: true, data: result };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "woocommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async update(
    id: string,
    incentive: Incentive,
  ): Promise<PlatformResult<WooCoupon>> {
    try {
      const couponData = this.fromNormalized(incentive);

      // Remove read-only and internal fields before sending to API
      const {
        id: _id,
        usage_count: _usageCount,
        date_created: _dateCreated,
        date_modified: _dateModified,
        rawExtensions: _rawExt,
        ...apiPayload
      } = couponData;

      const result = await this.request<WooCoupon>("PUT", id, apiPayload);

      // Reconstruct the full coupon with rawExtensions for round-trip fidelity
      const fullCoupon = { ...result, rawExtensions: couponData.rawExtensions };

      return { success: true, data: fullCoupon };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "woocommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async delete(id: string): Promise<PlatformResult<boolean>> {
    try {
      // WooCommerce requires ?force=true to permanently delete
      await this.request<WooCoupon>("DELETE", `${id}?force=true`);
      return { success: true, data: true };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "woocommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async list(filters?: ListFilters): Promise<PlatformResult<WooCoupon[]>> {
    try {
      const queryParams: string[] = [];

      if (filters?.limit !== undefined) {
        queryParams.push(`per_page=${filters.limit}`);
      }
      if (filters?.cursor !== undefined) {
        queryParams.push(`page=${filters.cursor}`);
      }
      if (filters?.createdAfter) {
        queryParams.push(`after=${filters.createdAfter.toISOString()}`);
      }
      if (filters?.createdBefore) {
        queryParams.push(`before=${filters.createdBefore.toISOString()}`);
      }

      const path = queryParams.length > 0 ? `?${queryParams.join("&")}` : "";

      const result = await this.request<WooCoupon[]>("GET", path);

      if (!result || !Array.isArray(result)) {
        return { success: true, data: [] };
      }

      return { success: true, data: result };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "woocommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  // ---------------------------------------------------------------------------
  // Normalization: WooCommerce -> Universal
  // ---------------------------------------------------------------------------

  toNormalized(coupon: WooCoupon): Incentive {
    // Recover original identity if preserved during fromNormalized round-trip
    const ext = coupon.rawExtensions;
    const originalId = ext?.["_dk_id"] as string | undefined;
    const originalPlatformId = ext?.["_dk_platformId"] as string | undefined;
    const originalPlatform = ext?.["_dk_platform"] as string | undefined;
    const originalStatus = ext?.["_dk_status"] as string | undefined;
    const isRoundTrip = originalId !== undefined;

    // Build limit object
    const limit: Record<string, unknown> = {};
    if (coupon.usage_limit != null && coupon.usage_limit > 0) {
      limit["totalUses"] = coupon.usage_limit;
    }
    if (coupon.usage_limit_per_user != null && coupon.usage_limit_per_user > 0) {
      limit["usesPerCustomer"] = coupon.usage_limit_per_user;
    }

    // Map individual_use to combinesWith if we have that info from round-trip
    // or if the coupon explicitly sets individual_use
    if (ext?.["_dk_combinesWith"]) {
      limit["combinesWith"] = ext["_dk_combinesWith"];
    } else if (coupon.individual_use) {
      limit["combinesWith"] = {
        orderDiscounts: false,
        productDiscounts: false,
        shippingDiscounts: false,
      };
    }

    // Build schedule object
    const schedule: Record<string, unknown> = {
      startsAt: ext?.["_dk_startsAt"]
        ? new Date(ext["_dk_startsAt"] as string)
        : new Date(),
    };
    if (coupon.date_expires) {
      schedule["endsAt"] = new Date(coupon.date_expires);
    }

    // Build subscription object (WooCommerce doesn't support subscriptions natively)
    const subscription: Record<string, unknown> = {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    };

    // Build conditions
    const conditions = this.normalizeConditions(coupon);

    // Build extensions, stripping internal _dk_ keys
    let extensions: Record<string, unknown> | undefined;
    if (ext) {
      const cleanExt = { ...ext };
      delete cleanExt["_dk_id"];
      delete cleanExt["_dk_platformId"];
      delete cleanExt["_dk_platform"];
      delete cleanExt["_dk_startsAt"];
      delete cleanExt["_dk_status"];
      delete cleanExt["_dk_combinesWith"];
      if (Object.keys(cleanExt).length > 0) {
        extensions = { woocommerce: cleanExt };
      }
    }

    // Add WooCommerce-specific extension fields that don't map to universal atoms
    const wooExtensions: Record<string, unknown> = {};
    if (coupon.exclude_sale_items) {
      wooExtensions["exclude_sale_items"] = true;
    }
    if (coupon.limit_usage_to_x_items != null && coupon.limit_usage_to_x_items > 0) {
      wooExtensions["limit_usage_to_x_items"] = coupon.limit_usage_to_x_items;
    }
    const maxAmount = parseFloat(coupon.maximum_amount);
    if (maxAmount > 0) {
      wooExtensions["maximum_amount"] = coupon.maximum_amount;
    }

    if (Object.keys(wooExtensions).length > 0) {
      if (extensions?.["woocommerce"]) {
        extensions["woocommerce"] = {
          ...(extensions["woocommerce"] as Record<string, unknown>),
          ...wooExtensions,
        };
      } else {
        extensions = extensions ?? {};
        extensions["woocommerce"] = wooExtensions;
      }
    }

    // Determine status: use preserved status on round-trip, otherwise derive from coupon
    const status = isRoundTrip && originalStatus
      ? originalStatus
      : this.normalizeStatus(coupon);

    // Build the incentive
    const incentive: Record<string, unknown> = {
      id: originalId ?? coupon.id.toString(),
      title: coupon.description || coupon.code,
      status,
      value: this.normalizeValue(coupon),
      scope: this.normalizeScope(coupon),
      conditions,
      limit,
      schedule,
      code: { type: "static" as const, code: coupon.code },
      subscription,
    };

    // Always include platformId/platform for round-trip fidelity
    if (isRoundTrip) {
      incentive["platformId"] = originalPlatformId;
      incentive["platform"] = originalPlatform;
    } else {
      incentive["platformId"] = coupon.id.toString();
      incentive["platform"] = "woocommerce";
    }

    if (extensions) {
      incentive["extensions"] = extensions;
    }

    return incentive as Incentive;
  }

  private normalizeStatus(
    coupon: WooCoupon,
  ): "active" | "expired" | "scheduled" | "draft" {
    // Check if expired by date
    if (coupon.date_expires) {
      const expiresDate = new Date(coupon.date_expires);
      if (expiresDate < new Date()) {
        return "expired";
      }
    }

    // WooCommerce doesn't have an explicit enabled/disabled flag like BigCommerce.
    // We'll treat any coupon without expiry or with future expiry as active.
    return "active";
  }

  private normalizeValue(coupon: WooCoupon): Value {
    const amount = parseFloat(coupon.amount);

    // If free_shipping is true AND the discount amount is 0, treat as free_shipping
    if (coupon.free_shipping && amount === 0) {
      return { type: "free_shipping" as const };
    }

    // If free_shipping is true but there's also a discount amount,
    // we preserve the primary discount type (free_shipping is a bonus)
    switch (coupon.discount_type) {
      case "percent":
        return {
          type: "percentage" as const,
          percentage: amount / 100,
        };

      case "fixed_cart":
        return {
          type: "fixed_amount" as const,
          amount,
          currency: "USD",
          appliesOnEachItem: false,
        };

      case "fixed_product":
        return {
          type: "fixed_amount" as const,
          amount,
          currency: "USD",
          appliesOnEachItem: true,
        };
    }
  }

  private normalizeScope(coupon: WooCoupon): Scope {
    // Product-level targeting
    if (coupon.product_ids.length > 0) {
      const scope: Record<string, unknown> = {
        type: "products",
        ids: coupon.product_ids.map((id) => id.toString()),
      };
      if (coupon.excluded_product_ids.length > 0) {
        scope["excluded"] = coupon.excluded_product_ids.map((id) => id.toString());
      }
      return scope as Scope;
    }

    // Category-level targeting
    if (coupon.product_categories.length > 0) {
      const scope: Record<string, unknown> = {
        type: "collections",
        ids: coupon.product_categories.map((id) => id.toString()),
      };
      if (coupon.excluded_product_categories.length > 0) {
        scope["excluded"] = coupon.excluded_product_categories.map((id) => id.toString());
      }
      return scope as Scope;
    }

    return { type: "all" };
  }

  private normalizeConditions(coupon: WooCoupon): Condition[] {
    const conditions: Condition[] = [];

    const minAmount = parseFloat(coupon.minimum_amount);
    if (minAmount > 0) {
      conditions.push({
        type: "minimum_subtotal",
        amount: minAmount,
        currency: "USD",
      });
    }

    // Map email_restrictions to customer eligibility
    if (coupon.email_restrictions.length > 0) {
      conditions.push({
        type: "customer_eligibility",
        eligibility: "specific",
        ids: coupon.email_restrictions,
      });
    }

    return conditions;
  }

  // ---------------------------------------------------------------------------
  // Normalization: Universal -> WooCommerce
  // ---------------------------------------------------------------------------

  fromNormalized(incentive: Incentive): WooCoupon {
    const couponType = this.getCouponType(incentive.value);
    const amount = this.getAmount(incentive.value);
    const isFreeShipping = incentive.value.type === "free_shipping";

    // Preserve original incentive identity in rawExtensions for lossless round-trip
    const existingExtensions =
      (incentive.extensions?.["woocommerce"] as Record<string, unknown>) ?? {};
    const rawExtensions: Record<string, unknown> = {
      ...existingExtensions,
      _dk_id: incentive.id,
      _dk_platformId: incentive.platformId,
      _dk_platform: incentive.platform,
      _dk_startsAt: incentive.schedule.startsAt.toISOString(),
      _dk_status: incentive.status,
    };

    // Preserve combinesWith for round-trip if present
    if (incentive.limit.combinesWith) {
      rawExtensions["_dk_combinesWith"] = incentive.limit.combinesWith;
    }

    // Build product/category targeting arrays
    const { productIds, excludedProductIds, categoryIds, excludedCategoryIds } =
      this.denormalizeScope(incentive.scope);

    // Build email restrictions from customer eligibility conditions
    const emailRestrictions = this.getEmailRestrictions(incentive.conditions);

    // Get minimum amount from conditions
    const minimumAmount = this.getMinimumAmount(incentive.conditions);

    // Map combinesWith to individual_use
    const individualUse = this.getIndividualUse(incentive.limit.combinesWith);

    // Get WooCommerce-specific extension fields
    const excludeSaleItems =
      (existingExtensions["exclude_sale_items"] as boolean) ?? false;
    const limitUsageToXItems =
      (existingExtensions["limit_usage_to_x_items"] as number | null) ?? null;
    const maximumAmount =
      (existingExtensions["maximum_amount"] as string) ?? "0";

    const coupon: WooCoupon = {
      id: incentive.platformId ? parseInt(incentive.platformId, 10) || 0 : 0,
      code:
        incentive.code.code ??
        incentive.title.toUpperCase().replace(/\s+/g, ""),
      amount: amount.toString(),
      discount_type: couponType,
      description: incentive.title,
      date_expires: this.getDateExpires(incentive.schedule.endsAt),
      usage_limit: incentive.limit.totalUses ?? null,
      usage_limit_per_user: incentive.limit.usesPerCustomer ?? null,
      limit_usage_to_x_items: limitUsageToXItems,
      individual_use: individualUse,
      product_ids: productIds,
      excluded_product_ids: excludedProductIds,
      product_categories: categoryIds,
      excluded_product_categories: excludedCategoryIds,
      exclude_sale_items: excludeSaleItems,
      minimum_amount: minimumAmount,
      maximum_amount: maximumAmount,
      email_restrictions: emailRestrictions,
      free_shipping: isFreeShipping,
      rawExtensions,
    };

    return coupon;
  }

  private getCouponType(value: Value): WooCouponType {
    switch (value.type) {
      case "percentage":
        return "percent";
      case "fixed_amount":
        return value.appliesOnEachItem ? "fixed_product" : "fixed_cart";
      case "free_shipping":
        // Free shipping uses percent type with 0 amount + free_shipping=true
        return "percent";
      case "bxgy":
        // BXGY is not natively supported; map to percent as closest match
        return "percent";
    }
  }

  private getAmount(value: Value): number {
    switch (value.type) {
      case "percentage":
        // WooCommerce expects whole number percentages (e.g., 25 for 25%)
        return value.percentage * 100;
      case "fixed_amount":
        return value.amount;
      case "free_shipping":
        return 0;
      case "bxgy":
        return 0;
    }
  }

  private denormalizeScope(scope: Scope): {
    productIds: number[];
    excludedProductIds: number[];
    categoryIds: number[];
    excludedCategoryIds: number[];
  } {
    switch (scope.type) {
      case "all":
        return {
          productIds: [],
          excludedProductIds: [],
          categoryIds: [],
          excludedCategoryIds: [],
        };
      case "products":
        return {
          productIds: scope.ids.map((id) => parseInt(id, 10)),
          excludedProductIds: (scope.excluded ?? []).map((id) => parseInt(id, 10)),
          categoryIds: [],
          excludedCategoryIds: [],
        };
      case "collections":
        return {
          productIds: [],
          excludedProductIds: [],
          categoryIds: scope.ids.map((id) => parseInt(id, 10)),
          excludedCategoryIds: (scope.excluded ?? []).map((id) => parseInt(id, 10)),
        };
      case "variants":
        // WooCommerce has limited variant support; fall back to product IDs
        return {
          productIds: scope.ids.map((id) => parseInt(id, 10)),
          excludedProductIds: [],
          categoryIds: [],
          excludedCategoryIds: [],
        };
    }
  }

  private getEmailRestrictions(conditions: Condition[]): string[] {
    const emailCondition = conditions.find(
      (c) => c.type === "customer_eligibility",
    );
    if (
      emailCondition &&
      emailCondition.type === "customer_eligibility" &&
      emailCondition.eligibility === "specific" &&
      emailCondition.ids
    ) {
      return emailCondition.ids;
    }
    return [];
  }

  private getMinimumAmount(conditions: Condition[]): string {
    const subtotalCondition = conditions.find(
      (c) => c.type === "minimum_subtotal",
    );
    if (subtotalCondition && subtotalCondition.type === "minimum_subtotal") {
      return subtotalCondition.amount.toString();
    }
    return "0";
  }

  private getIndividualUse(combinesWith?: {
    orderDiscounts: boolean;
    productDiscounts: boolean;
    shippingDiscounts: boolean;
  }): boolean {
    if (!combinesWith) {
      return false;
    }
    // If any combine flag is false, treat as individual_use
    // (WooCommerce only has a binary toggle)
    return (
      !combinesWith.orderDiscounts ||
      !combinesWith.productDiscounts ||
      !combinesWith.shippingDiscounts
    );
  }

  private getDateExpires(endsAt?: Date): string | null {
    if (!endsAt) return null;
    return endsAt.toISOString();
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  validateCapabilities(incentive: Incentive): ValidationResult {
    const warnings: Warning[] = [];
    const errors: ValidationIssue[] = [];

    // WooCommerce does not support auto-apply
    if (incentive.code.type === "auto_apply") {
      warnings.push({
        feature: "code.auto_apply",
        message:
          "WooCommerce does not support auto-apply discounts. A static coupon code will be required.",
      });
    }

    // WooCommerce does not support BXGY natively
    if (incentive.value.type === "bxgy") {
      warnings.push({
        feature: "value.bxgy",
        message:
          "WooCommerce does not support Buy X Get Y discounts natively. The coupon will be created as a percentage type with 0% discount.",
      });
    }

    // WooCommerce does not support subscription discounts natively
    if (incentive.subscription.appliesOnSubscription) {
      warnings.push({
        feature: "subscription",
        message:
          "WooCommerce coupons do not natively support subscription-specific discounts. This setting will be ignored. Consider using WooCommerce Subscriptions plugin.",
      });
    }

    // WooCommerce does not support per-type combine granularity
    if (incentive.limit.combinesWith) {
      const c = incentive.limit.combinesWith;
      const allSame =
        c.orderDiscounts === c.productDiscounts &&
        c.productDiscounts === c.shippingDiscounts;
      if (!allSame) {
        warnings.push({
          feature: "limit.combinesWith",
          message:
            "WooCommerce only supports a binary combine toggle (individual_use). Per-type combine granularity (order/product/shipping) will be flattened to a single boolean.",
        });
      }
    }

    // WooCommerce does not support dynamic codes
    if (incentive.code.type === "dynamic") {
      warnings.push({
        feature: "code.dynamic",
        message:
          "WooCommerce does not support dynamic code generation. The code will be treated as a static code.",
      });
    }

    // WooCommerce does not support country restrictions natively
    const hasCountryRestriction = incentive.conditions.some(
      (c) => c.type === "country_restriction",
    );
    if (hasCountryRestriction) {
      warnings.push({
        feature: "conditions.country_restriction",
        message:
          "WooCommerce does not natively support country restrictions on coupons. This condition will be ignored.",
      });
    }

    return {
      valid: errors.length === 0,
      warnings,
      errors,
    };
  }
}
