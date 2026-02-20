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
  BigCommerceAdapterConfig,
  BigCommerceCoupon,
  BigCommerceCouponType,
  BigCommerceAppliesTo,
} from "./types.js";

const DEFAULT_API_VERSION = "v2";

/**
 * BigCommerce REST v2 Coupons adapter for DiscountKit.
 *
 * Implements the {@link PlatformAdapter} interface to provide full CRUD operations
 * and bidirectional normalization between BigCommerce's REST v2 Coupon types and the
 * universal {@link Incentive} model.
 *
 * @remarks
 * Uses raw `fetch` for REST calls -- no BigCommerce SDK dependency.
 * Maps the 6 BigCommerce coupon types to the universal model:
 * - `percentage_discount` -> percentage value
 * - `per_item_discount` -> fixed_amount with appliesOnEachItem=true
 * - `per_total_discount` -> fixed_amount with appliesOnEachItem=false
 * - `shipping_discount` -> free_shipping (with amount as max price cap)
 * - `free_shipping` -> free_shipping (no cap)
 * - `promotion` -> maps based on context; BXGY generates an error in validateCapabilities
 *
 * BigCommerce quirks handled:
 * - Numeric IDs (converted to/from strings for universal model)
 * - `applies_to.ids = [0]` means "all products"
 * - RFC 2822 date format for `expires` field
 * - No dynamic codes, no auto-apply, no subscription support
 *
 * @example
 * ```ts
 * const adapter = new BigCommerceAdapter({
 *   storeHash: "abc123",
 *   accessToken: "my-token",
 * });
 *
 * const result = await adapter.create(incentive);
 * ```
 */
export class BigCommerceAdapter
  implements PlatformAdapter<BigCommerceCoupon>
{
  readonly platform = "bigcommerce";

  private readonly storeHash: string;
  private readonly accessToken: string;
  private readonly apiVersion: string;

  /** Overridable fetch for testing. */
  public fetchFn: typeof fetch = globalThis.fetch;

  constructor(config: BigCommerceAdapterConfig) {
    this.storeHash = config.storeHash;
    this.accessToken = config.accessToken;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
  }

  // ---------------------------------------------------------------------------
  // REST transport
  // ---------------------------------------------------------------------------

  private get baseUrl(): string {
    return `https://api.bigcommerce.com/stores/${this.storeHash}/${this.apiVersion}/coupons`;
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
      "X-Auth-Token": this.accessToken,
    };

    const response = await this.fetchFn(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let errorMessage = `BigCommerce API returned ${response.status}: ${response.statusText}`;
      try {
        const errorBody = (await response.json()) as Record<string, unknown>;
        if (errorBody["title"]) {
          errorMessage = `${errorMessage} - ${errorBody["title"] as string}`;
        }
      } catch {
        // Ignore JSON parse errors for error responses
      }
      throw new PlatformError(
        errorMessage,
        "bigcommerce",
        response.status,
      );
    }

    // DELETE returns 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  // ---------------------------------------------------------------------------
  // CRUD operations
  // ---------------------------------------------------------------------------

  async create(
    incentive: Incentive,
  ): Promise<PlatformResult<BigCommerceCoupon>> {
    try {
      const couponData = this.fromNormalized(incentive);

      // Remove read-only and internal fields before sending to API
      const { id: _id, num_uses: _numUses, date_created: _dateCreated, rawExtensions: _rawExt, ...apiPayload } =
        couponData;

      const result = await this.request<BigCommerceCoupon>("POST", "", apiPayload);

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
          "bigcommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async read(id: string): Promise<PlatformResult<BigCommerceCoupon>> {
    try {
      const result = await this.request<BigCommerceCoupon>("GET", id);

      if (!result) {
        return {
          success: false,
          error: new PlatformError(
            `Coupon ${id} not found`,
            "bigcommerce",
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
          "bigcommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async update(
    id: string,
    incentive: Incentive,
  ): Promise<PlatformResult<BigCommerceCoupon>> {
    try {
      const couponData = this.fromNormalized(incentive);
      couponData.id = parseInt(id, 10);

      // Remove read-only and internal fields before sending to API
      const { num_uses: _numUses, date_created: _dateCreated, rawExtensions: _rawExt, ...apiPayload } =
        couponData;

      const result = await this.request<BigCommerceCoupon>(
        "PUT",
        id,
        apiPayload,
      );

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
          "bigcommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async delete(id: string): Promise<PlatformResult<boolean>> {
    try {
      await this.request<void>("DELETE", id);
      return { success: true, data: true };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "bigcommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async list(
    filters?: ListFilters,
  ): Promise<PlatformResult<BigCommerceCoupon[]>> {
    try {
      const queryParams: string[] = [];

      if (filters?.limit !== undefined) {
        queryParams.push(`limit=${filters.limit}`);
      }
      if (filters?.cursor !== undefined) {
        queryParams.push(`page=${filters.cursor}`);
      }

      const path = queryParams.length > 0 ? `?${queryParams.join("&")}` : "";

      // BigCommerce v2 returns an array directly (not wrapped in { data })
      const result = await this.request<BigCommerceCoupon[]>("GET", path);

      if (!result || !Array.isArray(result)) {
        return { success: true, data: [] };
      }

      // Apply client-side filters that BC v2 doesn't support natively
      let coupons = result;

      if (filters?.status) {
        const isActive = filters.status === "active";
        coupons = coupons.filter((c) => c.enabled === isActive);
      }

      if (filters?.createdAfter) {
        const after = filters.createdAfter;
        coupons = coupons.filter((c) => {
          if (!c.date_created) return true;
          return new Date(c.date_created) >= after;
        });
      }

      if (filters?.createdBefore) {
        const before = filters.createdBefore;
        coupons = coupons.filter((c) => {
          if (!c.date_created) return true;
          return new Date(c.date_created) <= before;
        });
      }

      return { success: true, data: coupons };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "bigcommerce",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  // ---------------------------------------------------------------------------
  // Normalization: BigCommerce -> Universal
  // ---------------------------------------------------------------------------

  toNormalized(coupon: BigCommerceCoupon): Incentive {
    // Recover original identity if preserved during fromNormalized round-trip
    const ext = coupon.rawExtensions;
    const originalId = ext?.["_dk_id"] as string | undefined;
    const originalPlatformId = ext?.["_dk_platformId"] as string | undefined;
    const originalPlatform = ext?.["_dk_platform"] as string | undefined;
    const originalStatus = ext?.["_dk_status"] as string | undefined;
    const isRoundTrip = originalId !== undefined;

    // Build limit object
    const limit: Record<string, unknown> = {};
    if (coupon.max_uses > 0) {
      limit["totalUses"] = coupon.max_uses;
    }
    if (coupon.max_uses_per_customer > 0) {
      limit["usesPerCustomer"] = coupon.max_uses_per_customer;
    }

    // Build schedule object
    const schedule: Record<string, unknown> = {
      startsAt: ext?.["_dk_startsAt"]
        ? new Date(ext["_dk_startsAt"] as string)
        : new Date(),
    };
    if (coupon.expires && coupon.expires !== "") {
      schedule["endsAt"] = new Date(coupon.expires);
    }

    // Build subscription object (BC doesn't support subscriptions)
    const subscription: Record<string, unknown> = {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    };

    // Build extensions, stripping internal _dk_ keys
    let extensions: Record<string, unknown> | undefined;
    if (ext) {
      const cleanExt = { ...ext };
      delete cleanExt["_dk_id"];
      delete cleanExt["_dk_platformId"];
      delete cleanExt["_dk_platform"];
      delete cleanExt["_dk_startsAt"];
      delete cleanExt["_dk_status"];
      if (Object.keys(cleanExt).length > 0) {
        extensions = { bigcommerce: cleanExt };
      }
    }

    // Determine status: use preserved status on round-trip, otherwise derive from coupon
    const status = isRoundTrip && originalStatus
      ? originalStatus
      : this.normalizeStatus(coupon);

    // Build the incentive
    const incentive: Record<string, unknown> = {
      id: originalId ?? coupon.id.toString(),
      title: coupon.name,
      status,
      value: this.normalizeValue(coupon),
      scope: this.normalizeScope(coupon),
      conditions: this.normalizeConditions(coupon),
      limit,
      schedule,
      code: { type: "static" as const, code: coupon.code },
      subscription,
    };

    // Always include platformId/platform for round-trip fidelity
    if (isRoundTrip) {
      // Round-trip: preserve original values exactly (including undefined)
      incentive["platformId"] = originalPlatformId;
      incentive["platform"] = originalPlatform;
    } else {
      // Coming from a real BigCommerce API response
      incentive["platformId"] = coupon.id.toString();
      incentive["platform"] = "bigcommerce";
    }

    if (extensions) {
      incentive["extensions"] = extensions;
    }

    return incentive as Incentive;
  }

  private normalizeStatus(
    coupon: BigCommerceCoupon,
  ): "active" | "expired" | "scheduled" | "draft" {
    // Check if expired by date
    if (coupon.expires && coupon.expires !== "") {
      const expiresDate = new Date(coupon.expires);
      if (expiresDate < new Date()) {
        return "expired";
      }
    }

    if (!coupon.enabled) {
      return "draft";
    }

    return "active";
  }

  private normalizeValue(coupon: BigCommerceCoupon): Value {
    const amount = parseFloat(coupon.amount);

    switch (coupon.type) {
      case "percentage_discount":
        return {
          type: "percentage" as const,
          percentage: amount / 100,
        };

      case "per_item_discount":
        return {
          type: "fixed_amount" as const,
          amount,
          currency: "USD",
          appliesOnEachItem: true,
        };

      case "per_total_discount":
        return {
          type: "fixed_amount" as const,
          amount,
          currency: "USD",
          appliesOnEachItem: false,
        };

      case "shipping_discount":
        return {
          type: "free_shipping" as const,
          maxShippingPrice:
            amount > 0 ? { amount, currency: "USD" } : undefined,
        };

      case "free_shipping":
        return {
          type: "free_shipping" as const,
        };

      case "promotion":
        // Promotions map to percentage with 0 as a fallback
        return {
          type: "percentage" as const,
          percentage: amount > 0 ? amount / 100 : 0,
        };
    }
  }

  private normalizeScope(coupon: BigCommerceCoupon): Scope {
    const appliesTo = coupon.applies_to;

    // BigCommerce quirk: ids=[0] means "all items"
    if (
      !appliesTo ||
      (appliesTo.ids.length === 1 && appliesTo.ids[0] === 0)
    ) {
      return { type: "all" };
    }

    if (appliesTo.entity === "products") {
      return {
        type: "products",
        ids: appliesTo.ids.map((id) => id.toString()),
      };
    }

    if (appliesTo.entity === "categories") {
      return {
        type: "collections",
        ids: appliesTo.ids.map((id) => id.toString()),
      };
    }

    return { type: "all" };
  }

  private normalizeConditions(coupon: BigCommerceCoupon): Condition[] {
    const conditions: Condition[] = [];

    const minPurchase = parseFloat(coupon.min_purchase);
    if (minPurchase > 0) {
      conditions.push({
        type: "minimum_subtotal",
        amount: minPurchase,
        currency: "USD",
      });
    }

    return conditions;
  }

  // ---------------------------------------------------------------------------
  // Normalization: Universal -> BigCommerce
  // ---------------------------------------------------------------------------

  fromNormalized(incentive: Incentive): BigCommerceCoupon {
    const couponType = this.getCouponType(incentive.value);
    const amount = this.getAmount(incentive.value);

    // Preserve original incentive identity in rawExtensions for lossless round-trip
    const existingExtensions =
      (incentive.extensions?.["bigcommerce"] as Record<string, unknown>) ?? {};
    const rawExtensions: Record<string, unknown> = {
      ...existingExtensions,
      _dk_id: incentive.id,
      _dk_platformId: incentive.platformId,
      _dk_platform: incentive.platform,
      _dk_startsAt: incentive.schedule.startsAt.toISOString(),
      _dk_status: incentive.status,
    };

    const coupon: BigCommerceCoupon = {
      id: incentive.platformId ? parseInt(incentive.platformId, 10) || 0 : 0,
      name: incentive.title,
      type: couponType,
      amount: amount.toString(),
      min_purchase: this.getMinPurchase(incentive.conditions),
      expires: this.getExpires(incentive.schedule.endsAt),
      enabled: incentive.status === "active",
      code:
        incentive.code.code ??
        incentive.title.toUpperCase().replace(/\s+/g, ""),
      applies_to: this.denormalizeScope(incentive.scope),
      max_uses: incentive.limit.totalUses ?? 0,
      max_uses_per_customer: incentive.limit.usesPerCustomer ?? 0,
      rawExtensions,
    };

    return coupon;
  }

  private getCouponType(value: Value): BigCommerceCouponType {
    switch (value.type) {
      case "percentage":
        return "percentage_discount";
      case "fixed_amount":
        return value.appliesOnEachItem
          ? "per_item_discount"
          : "per_total_discount";
      case "free_shipping":
        return value.maxShippingPrice ? "shipping_discount" : "free_shipping";
      case "bxgy":
        // BXGY is not natively supported; map to promotion as closest match
        return "promotion";
    }
  }

  private getAmount(value: Value): number {
    switch (value.type) {
      case "percentage":
        // BigCommerce expects whole number percentages (e.g., 25 for 25%)
        return value.percentage * 100;
      case "fixed_amount":
        return value.amount;
      case "free_shipping":
        return value.maxShippingPrice?.amount ?? 0;
      case "bxgy":
        return 0;
    }
  }

  private getMinPurchase(conditions: Condition[]): string {
    const subtotalCondition = conditions.find(
      (c) => c.type === "minimum_subtotal",
    );
    if (subtotalCondition && subtotalCondition.type === "minimum_subtotal") {
      return subtotalCondition.amount.toString();
    }
    return "0";
  }

  private getExpires(endsAt?: Date): string {
    if (!endsAt) return "";
    // BigCommerce expects RFC 2822 formatted dates
    return endsAt.toUTCString();
  }

  private denormalizeScope(scope: Scope): BigCommerceAppliesTo {
    switch (scope.type) {
      case "all":
        // BigCommerce quirk: ids=[0] means "all items"
        return { entity: "products", ids: [0] };
      case "products":
        return {
          entity: "products",
          ids: scope.ids.map((id) => parseInt(id, 10)),
        };
      case "collections":
        return {
          entity: "categories",
          ids: scope.ids.map((id) => parseInt(id, 10)),
        };
      case "variants":
        // BigCommerce doesn't support variant-level targeting directly;
        // fall back to all products
        return { entity: "products", ids: [0] };
    }
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  validateCapabilities(incentive: Incentive): ValidationResult {
    const warnings: Warning[] = [];
    const errors: ValidationIssue[] = [];

    // BigCommerce does not support dynamic codes
    if (incentive.code.type === "dynamic") {
      warnings.push({
        feature: "code.dynamic",
        message:
          "BigCommerce does not support dynamic code generation. The code will be treated as a static code.",
      });
    }

    // BigCommerce does not support auto-apply
    if (incentive.code.type === "auto_apply") {
      warnings.push({
        feature: "code.auto_apply",
        message:
          "BigCommerce does not support auto-apply discounts. A static code will be required.",
      });
    }

    // BigCommerce does not support subscription discounts
    if (incentive.subscription.appliesOnSubscription) {
      warnings.push({
        feature: "subscription",
        message:
          "BigCommerce coupons do not support subscription-specific discounts. This setting will be ignored.",
      });
    }

    // BigCommerce does not support BXGY natively
    if (incentive.value.type === "bxgy") {
      errors.push({
        feature: "value.bxgy",
        message:
          "BigCommerce does not support Buy X Get Y discounts natively. Use the promotion coupon type as a workaround.",
      });
    }

    return {
      valid: errors.length === 0,
      warnings,
      errors,
    };
  }
}
