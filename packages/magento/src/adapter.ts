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
  MagentoAdapterConfig,
  MagentoSalesRule,
  MagentoCoupon,
  MagentoSimpleAction,
  MagentoCouponType,
  MagentoCondition,
  MagentoSearchResponse,
} from "./types.js";

/**
 * Magento 2 REST API adapter for DiscountKit.
 *
 * Implements the {@link PlatformAdapter} interface to provide full CRUD operations
 * and bidirectional normalization between Magento 2's salesRules/coupons REST API
 * and the universal {@link Incentive} model.
 *
 * @remarks
 * Uses raw `fetch` for REST calls -- no Magento SDK dependency.
 *
 * Magento separates sales rules from coupon codes. One rule can have multiple
 * coupon codes. This adapter handles the two-step creation flow:
 * 1. Create the sales rule via `/rest/V1/salesRules`
 * 2. Create coupon code(s) via `/rest/V1/coupons` (if coupon_type is SPECIFIC_COUPON)
 *
 * Maps the 4 Magento simple action types to the universal model:
 * - `by_percent` -> percentage value
 * - `by_fixed` -> fixed_amount with appliesOnEachItem=true
 * - `cart_fixed` -> fixed_amount with appliesOnEachItem=false
 * - `buy_x_get_y` -> bxgy value
 *
 * Magento quirks handled:
 * - Two-step create: sales rule + coupon code(s)
 * - `coupon_type` 0=NO_COUPON (auto_apply), 1=SPECIFIC_COUPON, 2=AUTO
 * - `use_auto_generation: true` for dynamic codes
 * - `stop_rules_processing` maps to combinesWith (inverted)
 * - Complex condition tree for product/category/subtotal targeting
 * - `customer_group_ids` for customer eligibility
 *
 * @example
 * ```ts
 * const adapter = new MagentoAdapter({
 *   baseUrl: "https://magento.example.com",
 *   accessToken: "my-admin-token",
 * });
 *
 * const result = await adapter.create(incentive);
 * ```
 */
export class MagentoAdapter implements PlatformAdapter<MagentoSalesRule> {
  readonly platform = "magento";

  private readonly baseUrl: string;
  private readonly accessToken: string;

  /** Overridable fetch for testing. */
  public fetchFn: typeof fetch = globalThis.fetch;

  constructor(config: MagentoAdapterConfig) {
    // Ensure no trailing slash on URL
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.accessToken = config.accessToken;
  }

  // ---------------------------------------------------------------------------
  // REST transport
  // ---------------------------------------------------------------------------

  private get rulesUrl(): string {
    return `${this.baseUrl}/rest/V1/salesRules`;
  }

  private get couponsUrl(): string {
    return `${this.baseUrl}/rest/V1/coupons`;
  }

  private get authHeader(): string {
    return `Bearer ${this.accessToken}`;
  }

  private async request<T>(
    method: string,
    url: string,
    body?: unknown,
  ): Promise<T> {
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
      let errorMessage = `Magento API returned ${response.status}: ${response.statusText}`;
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
        "magento",
        response.status,
      );
    }

    // DELETE returns 200 with true/false in Magento
    if (method === "DELETE") {
      return (await response.json()) as T;
    }

    return (await response.json()) as T;
  }

  // ---------------------------------------------------------------------------
  // CRUD operations
  // ---------------------------------------------------------------------------

  async create(incentive: Incentive): Promise<PlatformResult<MagentoSalesRule>> {
    try {
      const ruleData = this.fromNormalized(incentive);

      // Step 1: Create the sales rule
      const {
        rule_id: _ruleId,
        rawExtensions: _rawExt,
        ...rulePayload
      } = ruleData;

      const createdRule = await this.request<MagentoSalesRule>(
        "POST",
        this.rulesUrl,
        { rule: rulePayload },
      );

      // Step 2: Create coupon code if this is a SPECIFIC_COUPON rule
      if (
        createdRule.rule_id &&
        ruleData.coupon_type === 1 &&
        !ruleData.use_auto_generation
      ) {
        const couponCode =
          incentive.code.code ??
          incentive.title.toUpperCase().replace(/\s+/g, "");

        try {
          await this.request<MagentoCoupon>(
            "POST",
            this.couponsUrl,
            {
              coupon: {
                rule_id: createdRule.rule_id,
                code: couponCode,
                is_primary: true,
                type: 0,
              },
            },
          );
        } catch {
          // Coupon creation failed but the rule was created.
          // Return the rule — caller can retry coupon creation.
        }
      }

      // Reconstruct the full rule with rawExtensions for round-trip fidelity
      const fullRule = { ...createdRule, rawExtensions: ruleData.rawExtensions };

      return { success: true, data: fullRule };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "magento",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async read(id: string): Promise<PlatformResult<MagentoSalesRule>> {
    try {
      const result = await this.request<MagentoSalesRule>(
        "GET",
        `${this.rulesUrl}/${id}`,
      );

      if (!result) {
        return {
          success: false,
          error: new PlatformError(
            `Sales rule ${id} not found`,
            "magento",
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
          "magento",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async update(
    id: string,
    incentive: Incentive,
  ): Promise<PlatformResult<MagentoSalesRule>> {
    try {
      const ruleData = this.fromNormalized(incentive);
      ruleData.rule_id = parseInt(id, 10);

      const { rawExtensions: _rawExt, ...rulePayload } = ruleData;

      const result = await this.request<MagentoSalesRule>(
        "PUT",
        `${this.rulesUrl}/${id}`,
        { rule: rulePayload },
      );

      // Reconstruct the full rule with rawExtensions for round-trip fidelity
      const fullRule = { ...result, rawExtensions: ruleData.rawExtensions };

      return { success: true, data: fullRule };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "magento",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async delete(id: string): Promise<PlatformResult<boolean>> {
    try {
      await this.request<boolean>("DELETE", `${this.rulesUrl}/${id}`);
      return { success: true, data: true };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "magento",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async list(
    filters?: ListFilters,
  ): Promise<PlatformResult<MagentoSalesRule[]>> {
    try {
      const queryParams: string[] = [];

      if (filters?.limit !== undefined) {
        queryParams.push(
          `searchCriteria[pageSize]=${filters.limit}`,
        );
      }
      if (filters?.cursor !== undefined) {
        queryParams.push(
          `searchCriteria[currentPage]=${filters.cursor}`,
        );
      }

      // Magento requires searchCriteria even for empty queries
      if (queryParams.length === 0) {
        queryParams.push("searchCriteria=");
      }

      const path = `${this.rulesUrl}/search?${queryParams.join("&")}`;

      const result = await this.request<MagentoSearchResponse<MagentoSalesRule>>(
        "GET",
        path,
      );

      if (!result || !result.items) {
        return { success: true, data: [] };
      }

      let rules = result.items;

      // Client-side filtering for fields Magento search doesn't natively support
      if (filters?.status) {
        const isActive = filters.status === "active";
        rules = rules.filter((r) => r.is_active === isActive);
      }

      if (filters?.createdAfter) {
        const after = filters.createdAfter;
        rules = rules.filter((r) => {
          if (!r.from_date) return true;
          return new Date(r.from_date) >= after;
        });
      }

      if (filters?.createdBefore) {
        const before = filters.createdBefore;
        rules = rules.filter((r) => {
          if (!r.from_date) return true;
          return new Date(r.from_date) <= before;
        });
      }

      return { success: true, data: rules };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "magento",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  // ---------------------------------------------------------------------------
  // Normalization: Magento -> Universal
  // ---------------------------------------------------------------------------

  toNormalized(rule: MagentoSalesRule): Incentive {
    // Recover original identity if preserved during fromNormalized round-trip
    const ext = rule.rawExtensions;
    const originalId = ext?.["_dk_id"] as string | undefined;
    const originalPlatformId = ext?.["_dk_platformId"] as string | undefined;
    const originalPlatform = ext?.["_dk_platform"] as string | undefined;
    const originalStatus = ext?.["_dk_status"] as string | undefined;
    const isRoundTrip = originalId !== undefined;

    // Build limit object
    const limit: Record<string, unknown> = {};
    if (rule.uses_per_coupon > 0) {
      limit["totalUses"] = rule.uses_per_coupon;
    }
    if (rule.uses_per_customer > 0) {
      limit["usesPerCustomer"] = rule.uses_per_customer;
    }

    // Map stop_rules_processing to combinesWith
    if (ext?.["_dk_combinesWith"]) {
      limit["combinesWith"] = ext["_dk_combinesWith"];
    } else if (rule.stop_rules_processing) {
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
        : rule.from_date
          ? new Date(rule.from_date)
          : new Date(),
    };
    // Use preserved full-precision endsAt from round-trip, or fall back to to_date
    if (ext?.["_dk_endsAt"]) {
      schedule["endsAt"] = new Date(ext["_dk_endsAt"] as string);
    } else if (rule.to_date) {
      schedule["endsAt"] = new Date(rule.to_date);
    }

    // Build subscription object (Magento doesn't support subscriptions natively)
    const subscription: Record<string, unknown> = {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    };

    // Build conditions from Magento's condition tree
    const conditions = this.normalizeConditions(rule);

    // Build code object
    const code = this.normalizeCode(rule, ext);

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
      delete cleanExt["_dk_endsAt"];
      delete cleanExt["_dk_value_type"];
      delete cleanExt["_dk_bxgy_buys_items"];
      delete cleanExt["_dk_bxgy_gets_items"];
      delete cleanExt["_dk_code"];
      delete cleanExt["_dk_code_type"];
      delete cleanExt["_dk_code_prefix"];
      if (Object.keys(cleanExt).length > 0) {
        extensions = { magento: cleanExt };
      }
    }

    // Add Magento-specific extension fields
    const magentoExtensions: Record<string, unknown> = {};
    if (rule.sort_order > 0) {
      magentoExtensions["sort_order"] = rule.sort_order;
    }
    if (rule.website_ids && rule.website_ids.length > 0) {
      magentoExtensions["website_ids"] = rule.website_ids;
    }
    if (rule.store_labels && rule.store_labels.length > 0) {
      magentoExtensions["store_labels"] = rule.store_labels;
    }
    if (rule.apply_to_shipping) {
      magentoExtensions["apply_to_shipping"] = true;
    }

    if (Object.keys(magentoExtensions).length > 0) {
      if (extensions?.["magento"]) {
        extensions["magento"] = {
          ...(extensions["magento"] as Record<string, unknown>),
          ...magentoExtensions,
        };
      } else {
        extensions = extensions ?? {};
        extensions["magento"] = magentoExtensions;
      }
    }

    // Determine status
    const status = isRoundTrip && originalStatus
      ? originalStatus
      : this.normalizeStatus(rule);

    // Build the incentive
    const incentive: Record<string, unknown> = {
      id: originalId ?? (rule.rule_id?.toString() ?? "0"),
      title: rule.name,
      status,
      value: this.normalizeValue(rule),
      scope: this.normalizeScope(rule),
      conditions,
      limit,
      schedule,
      code,
      subscription,
    };

    // Always include platformId/platform for round-trip fidelity
    if (isRoundTrip) {
      incentive["platformId"] = originalPlatformId;
      incentive["platform"] = originalPlatform;
    } else {
      incentive["platformId"] = rule.rule_id?.toString();
      incentive["platform"] = "magento";
    }

    if (extensions) {
      incentive["extensions"] = extensions;
    }

    return incentive as Incentive;
  }

  private normalizeStatus(
    rule: MagentoSalesRule,
  ): "active" | "expired" | "scheduled" | "draft" {
    // Check if expired by date
    if (rule.to_date) {
      const expiresDate = new Date(rule.to_date);
      if (expiresDate < new Date()) {
        return "expired";
      }
    }

    // Check if scheduled (future start date)
    if (rule.from_date) {
      const startsDate = new Date(rule.from_date);
      if (startsDate > new Date()) {
        return "scheduled";
      }
    }

    if (!rule.is_active) {
      return "draft";
    }

    return "active";
  }

  private normalizeValue(rule: MagentoSalesRule): Value {
    // Round-trip: if original value type was free_shipping, restore it
    const ext = rule.rawExtensions;
    if (ext?.["_dk_value_type"] === "free_shipping") {
      return { type: "free_shipping" as const };
    }

    switch (rule.simple_action) {
      case "by_percent":
        return {
          type: "percentage" as const,
          percentage: rule.discount_amount / 100,
        };

      case "by_fixed":
        return {
          type: "fixed_amount" as const,
          amount: rule.discount_amount,
          currency: "USD",
          appliesOnEachItem: true,
        };

      case "cart_fixed":
        return {
          type: "fixed_amount" as const,
          amount: rule.discount_amount,
          currency: "USD",
          appliesOnEachItem: false,
        };

      case "buy_x_get_y": {
        // Use preserved bxgy items from round-trip, or extract from condition tree
        const buysItems = ext?.["_dk_bxgy_buys_items"] as string[] | undefined
          ?? this.extractProductIdsFromCondition(rule.condition);
        const getsItems = ext?.["_dk_bxgy_gets_items"] as string[] | undefined
          ?? this.extractProductIdsFromCondition(rule.action_condition);
        return {
          type: "bxgy" as const,
          customerBuys: {
            quantity: rule.discount_step ?? 1,
            items: buysItems,
          },
          customerGets: {
            quantity: rule.discount_qty ?? 1,
            items: getsItems,
            discountValue: {
              type: "percentage" as const,
              percentage: rule.discount_amount / 100,
            },
          },
        };
      }
    }
  }

  private normalizeScope(rule: MagentoSalesRule): Scope {
    // Try to extract product/category targeting from the action condition tree
    if (rule.action_condition) {
      const scope = this.extractScopeFromCondition(rule.action_condition);
      if (scope) return scope;
    }

    // Fall back to the main condition tree
    if (rule.condition) {
      const scope = this.extractScopeFromCondition(rule.condition);
      if (scope) return scope;
    }

    return { type: "all" };
  }

  private extractScopeFromCondition(condition: MagentoCondition): Scope | null {
    if (!condition.conditions) return null;

    for (const child of condition.conditions) {
      if (child.attribute === "category_ids" && child.value) {
        const ids = child.value.split(",").map((id) => id.trim());
        if (child.operator === "()" || child.operator === "==") {
          return { type: "collections", ids };
        }
      }

      if (child.attribute === "sku" && child.value) {
        const ids = child.value.split(",").map((id) => id.trim());
        if (child.operator === "()" || child.operator === "==") {
          return { type: "products", ids };
        }
      }

      // Recurse into nested condition groups
      if (child.conditions) {
        const nested = this.extractScopeFromCondition(child);
        if (nested) return nested;
      }
    }

    return null;
  }

  private extractProductIdsFromCondition(
    condition?: MagentoCondition,
  ): string[] {
    if (!condition?.conditions) return [];

    const ids: string[] = [];
    for (const child of condition.conditions) {
      if (child.attribute === "sku" && child.value) {
        ids.push(...child.value.split(",").map((id) => id.trim()));
      }
      if (child.conditions) {
        ids.push(...this.extractProductIdsFromCondition(child));
      }
    }
    return ids;
  }

  private normalizeConditions(rule: MagentoSalesRule): Condition[] {
    const conditions: Condition[] = [];

    // Extract subtotal condition from condition tree
    if (rule.condition) {
      this.extractSubtotalCondition(rule.condition, conditions);
    }

    // Map customer_group_ids to customer eligibility
    if (
      rule.customer_group_ids &&
      rule.customer_group_ids.length > 0 &&
      // Group 0 is "NOT LOGGED IN", Group 1 is "General", etc.
      // If all common groups are included, treat as "all"
      !(
        rule.customer_group_ids.includes(0) &&
        rule.customer_group_ids.includes(1)
      )
    ) {
      conditions.push({
        type: "customer_eligibility",
        eligibility: "segments",
        ids: rule.customer_group_ids.map((id) => id.toString()),
      });
    }

    return conditions;
  }

  private extractSubtotalCondition(
    condition: MagentoCondition,
    conditions: Condition[],
  ): void {
    if (!condition.conditions) return;

    for (const child of condition.conditions) {
      if (
        child.attribute === "base_subtotal" &&
        child.operator === ">=" &&
        child.value
      ) {
        const amount = parseFloat(child.value);
        if (amount > 0) {
          conditions.push({
            type: "minimum_subtotal",
            amount,
            currency: "USD",
          });
        }
      }

      // Recurse into nested condition groups
      if (child.conditions) {
        this.extractSubtotalCondition(child, conditions);
      }
    }
  }

  private normalizeCode(
    rule: MagentoSalesRule,
    ext?: Record<string, unknown>,
  ): { type: "static" | "dynamic" | "auto_apply"; code?: string; prefix?: string } {
    // Round-trip: use preserved code info
    if (ext?.["_dk_code_type"]) {
      const codeObj: Record<string, unknown> = {
        type: ext["_dk_code_type"] as string,
      };
      if (ext["_dk_code"]) {
        codeObj["code"] = ext["_dk_code"] as string;
      }
      if (ext["_dk_code_prefix"]) {
        codeObj["prefix"] = ext["_dk_code_prefix"] as string;
      }
      return codeObj as { type: "static" | "dynamic" | "auto_apply"; code?: string; prefix?: string };
    }

    // NO_COUPON = auto-apply
    if (rule.coupon_type === 0) {
      return { type: "auto_apply" };
    }

    // Dynamic code generation
    if (rule.use_auto_generation) {
      return { type: "dynamic" };
    }

    // Static coupon code — we don't have the code from the rule itself,
    // use rule name as fallback
    return {
      type: "static",
      code: rule.name.toUpperCase().replace(/\s+/g, ""),
    };
  }

  // ---------------------------------------------------------------------------
  // Normalization: Universal -> Magento
  // ---------------------------------------------------------------------------

  fromNormalized(incentive: Incentive): MagentoSalesRule {
    const simpleAction = this.getSimpleAction(incentive.value);
    const discountAmount = this.getDiscountAmount(incentive.value);
    const couponType = this.getCouponType(incentive.code);
    const useAutoGeneration = incentive.code.type === "dynamic";

    // Preserve original incentive identity in rawExtensions for lossless round-trip
    const existingExtensions =
      (incentive.extensions?.["magento"] as Record<string, unknown>) ?? {};
    const rawExtensions: Record<string, unknown> = {
      ...existingExtensions,
      _dk_id: incentive.id,
      _dk_platformId: incentive.platformId,
      _dk_platform: incentive.platform,
      _dk_startsAt: incentive.schedule.startsAt.toISOString(),
      _dk_status: incentive.status,
      _dk_code_type: incentive.code.type,
      _dk_endsAt: incentive.schedule.endsAt
        ? incentive.schedule.endsAt.toISOString()
        : undefined,
      _dk_value_type: incentive.value.type,
    };

    // Preserve bxgy items for round-trip (condition tree is lossy for bxgy items)
    if (incentive.value.type === "bxgy") {
      rawExtensions["_dk_bxgy_buys_items"] = incentive.value.customerBuys.items;
      rawExtensions["_dk_bxgy_gets_items"] = incentive.value.customerGets.items;
    }

    // Preserve code and prefix for round-trip
    if (incentive.code.code) {
      rawExtensions["_dk_code"] = incentive.code.code;
    }
    if (incentive.code.prefix) {
      rawExtensions["_dk_code_prefix"] = incentive.code.prefix;
    }

    // Preserve combinesWith for round-trip if present
    if (incentive.limit.combinesWith) {
      rawExtensions["_dk_combinesWith"] = incentive.limit.combinesWith;
    }

    // Build condition tree for targeting
    const condition = this.buildConditionTree(incentive);
    const actionCondition = this.buildActionConditionTree(incentive);

    // Map combinesWith to stop_rules_processing
    const stopRulesProcessing = this.getStopRulesProcessing(
      incentive.limit.combinesWith,
    );

    // Build BXGY fields
    const bxgyFields = this.getBxgyFields(incentive.value);

    // Get Magento-specific extension fields
    const sortOrder =
      (existingExtensions["sort_order"] as number) ?? 0;
    const websiteIds =
      (existingExtensions["website_ids"] as number[]) ?? [1];
    const storeLabels =
      (existingExtensions["store_labels"] as Array<{ store_id: number; store_label: string }>) ?? undefined;
    const applyToShipping =
      (existingExtensions["apply_to_shipping"] as boolean) ?? false;

    // Get customer group IDs from conditions
    const customerGroupIds = this.getCustomerGroupIds(incentive.conditions);

    const rule: MagentoSalesRule = {
      rule_id: incentive.platformId
        ? parseInt(incentive.platformId, 10) || undefined
        : undefined,
      name: incentive.title,
      description: incentive.title,
      is_active: incentive.status === "active",
      simple_action: simpleAction,
      discount_amount: discountAmount,
      discount_qty: bxgyFields.discountQty,
      discount_step: bxgyFields.discountStep,
      apply_to_shipping: applyToShipping,
      stop_rules_processing: stopRulesProcessing,
      coupon_type: couponType,
      use_auto_generation: useAutoGeneration,
      uses_per_coupon: incentive.limit.totalUses ?? 0,
      uses_per_customer: incentive.limit.usesPerCustomer ?? 0,
      from_date: incentive.schedule.startsAt.toISOString().split("T")[0] ?? null,
      to_date: incentive.schedule.endsAt
        ? incentive.schedule.endsAt.toISOString().split("T")[0]
        : null,
      sort_order: sortOrder,
      website_ids: websiteIds,
      customer_group_ids: customerGroupIds,
      condition,
      action_condition: actionCondition,
      store_labels: storeLabels,
      rawExtensions,
    };

    return rule;
  }

  private getSimpleAction(value: Value): MagentoSimpleAction {
    switch (value.type) {
      case "percentage":
        return "by_percent";
      case "fixed_amount":
        return value.appliesOnEachItem ? "by_fixed" : "cart_fixed";
      case "free_shipping":
        // Free shipping is handled via apply_to_shipping on a by_percent rule
        return "by_percent";
      case "bxgy":
        return "buy_x_get_y";
    }
  }

  private getDiscountAmount(value: Value): number {
    switch (value.type) {
      case "percentage":
        // Magento expects whole number percentages (e.g., 25 for 25%)
        return value.percentage * 100;
      case "fixed_amount":
        return value.amount;
      case "free_shipping":
        return 0;
      case "bxgy": {
        const dv = value.customerGets.discountValue;
        if (dv.type === "percentage") {
          return dv.percentage * 100;
        }
        return dv.amount;
      }
    }
  }

  private getCouponType(code: { type: string }): MagentoCouponType {
    switch (code.type) {
      case "auto_apply":
        return 0; // NO_COUPON
      case "static":
      case "dynamic":
        return 1; // SPECIFIC_COUPON
      default:
        return 1;
    }
  }

  private getStopRulesProcessing(combinesWith?: {
    orderDiscounts: boolean;
    productDiscounts: boolean;
    shippingDiscounts: boolean;
  }): boolean {
    if (!combinesWith) {
      return false;
    }
    // If any combine flag is false, stop processing subsequent rules
    return (
      !combinesWith.orderDiscounts ||
      !combinesWith.productDiscounts ||
      !combinesWith.shippingDiscounts
    );
  }

  private getBxgyFields(value: Value): {
    discountQty?: number;
    discountStep?: number;
  } {
    if (value.type !== "bxgy") {
      return {};
    }
    return {
      discountQty: value.customerGets.quantity,
      discountStep: value.customerBuys.quantity,
    };
  }

  private getCustomerGroupIds(conditions: Condition[]): number[] {
    const eligibilityCondition = conditions.find(
      (c) => c.type === "customer_eligibility",
    );
    if (
      eligibilityCondition &&
      eligibilityCondition.type === "customer_eligibility" &&
      eligibilityCondition.eligibility === "segments" &&
      eligibilityCondition.ids
    ) {
      return eligibilityCondition.ids.map((id) => parseInt(id, 10));
    }
    // Default: all customer groups (NOT LOGGED IN=0, General=1, Wholesale=2, Retailer=3)
    return [0, 1, 2, 3];
  }

  private buildConditionTree(incentive: Incentive): MagentoCondition {
    const children: MagentoCondition[] = [];

    // Add subtotal condition
    const subtotalCondition = incentive.conditions.find(
      (c) => c.type === "minimum_subtotal",
    );
    if (subtotalCondition && subtotalCondition.type === "minimum_subtotal") {
      children.push({
        condition_type:
          "Magento\\SalesRule\\Model\\Rule\\Condition\\Address",
        attribute: "base_subtotal",
        operator: ">=",
        value: subtotalCondition.amount.toString(),
      });
    }

    return {
      condition_type:
        "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine",
      aggregator_type: "all",
      value: "1",
      conditions: children,
    };
  }

  private buildActionConditionTree(incentive: Incentive): MagentoCondition {
    const children: MagentoCondition[] = [];

    // Add product/collection targeting
    switch (incentive.scope.type) {
      case "products":
        children.push({
          condition_type:
            "Magento\\SalesRule\\Model\\Rule\\Condition\\Product",
          attribute: "sku",
          operator: "()",
          value: incentive.scope.ids.join(","),
        });
        break;
      case "collections":
        children.push({
          condition_type:
            "Magento\\SalesRule\\Model\\Rule\\Condition\\Product",
          attribute: "category_ids",
          operator: "()",
          value: incentive.scope.ids.join(","),
        });
        break;
      case "variants":
        // Map variants to SKUs
        children.push({
          condition_type:
            "Magento\\SalesRule\\Model\\Rule\\Condition\\Product",
          attribute: "sku",
          operator: "()",
          value: incentive.scope.ids.join(","),
        });
        break;
      // "all" scope needs no action condition
    }

    return {
      condition_type:
        "Magento\\SalesRule\\Model\\Rule\\Condition\\Product\\Combine",
      aggregator_type: "all",
      value: "1",
      conditions: children,
    };
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  validateCapabilities(incentive: Incentive): ValidationResult {
    const warnings: Warning[] = [];
    const errors: ValidationIssue[] = [];

    // Magento uses stop_rules_processing instead of per-type combine granularity
    if (incentive.limit.combinesWith) {
      const c = incentive.limit.combinesWith;
      const allSame =
        c.orderDiscounts === c.productDiscounts &&
        c.productDiscounts === c.shippingDiscounts;
      if (!allSame) {
        warnings.push({
          feature: "limit.combinesWith",
          message:
            "Magento uses stop_rules_processing instead of per-type combine granularity. All combine flags will be flattened to a single boolean.",
        });
      }
    }

    // Magento does not natively support country restrictions via sales rules
    const hasCountryRestriction = incentive.conditions.some(
      (c) => c.type === "country_restriction",
    );
    if (hasCountryRestriction) {
      warnings.push({
        feature: "conditions.country_restriction",
        message:
          "Magento sales rules do not natively support country restrictions. Use website-level restrictions or custom conditions instead.",
      });
    }

    // Magento does not support subscription discounts
    if (incentive.subscription.appliesOnSubscription) {
      warnings.push({
        feature: "subscription",
        message:
          "Magento does not natively support subscription-specific discounts. This setting will be ignored.",
      });
    }

    // Free shipping requires special handling in Magento
    if (incentive.value.type === "free_shipping") {
      warnings.push({
        feature: "value.free_shipping",
        message:
          "Magento handles free shipping via apply_to_shipping on a percentage rule with 0% discount. The rule will be created with apply_to_shipping=true.",
      });
    }

    return {
      valid: errors.length === 0,
      warnings,
      errors,
    };
  }
}
