import type {
  PlatformAdapter,
  PlatformResult,
  ListFilters,
  ValidationResult,
  Incentive,
  Value,
  Scope,
  Condition,
} from "@discountkit/core";
import { PlatformError } from "@discountkit/core";
import type {
  ShopifyAdapterConfig,
  ShopifyDiscount,
  ShopifyDiscountItems,
  ShopifyCustomerGets,
  ShopifyCombinesWith,
  ShopifyMoneyV2,
  ShopifyGraphQLResponse,
  ShopifyUserError,
} from "./types.js";
import {
  DISCOUNT_CODE_BASIC_CREATE,
  DISCOUNT_CODE_FREE_SHIPPING_CREATE,
  DISCOUNT_CODE_BXGY_CREATE,
  DISCOUNT_AUTOMATIC_BASIC_CREATE,
  DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE,
  DISCOUNT_AUTOMATIC_BXGY_CREATE,
  DISCOUNT_CODE_BASIC_UPDATE,
  DISCOUNT_CODE_FREE_SHIPPING_UPDATE,
  DISCOUNT_CODE_BXGY_UPDATE,
  DISCOUNT_AUTOMATIC_BASIC_UPDATE,
  DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE,
  DISCOUNT_AUTOMATIC_BXGY_UPDATE,
  DISCOUNT_CODE_DELETE,
  DISCOUNT_AUTOMATIC_DELETE,
  DISCOUNT_CODE_NODE_QUERY,
  DISCOUNT_AUTOMATIC_NODE_QUERY,
  DISCOUNT_NODES_LIST_QUERY,
} from "./queries.js";

const DEFAULT_API_VERSION = "2024-10";

/**
 * Shopify Admin GraphQL adapter for DiscountKit.
 *
 * Implements the {@link PlatformAdapter} interface to provide full CRUD operations
 * and bidirectional normalization between Shopify's GraphQL discount types and the
 * universal {@link Incentive} model.
 *
 * @remarks
 * Uses raw `fetch` for GraphQL calls -- no Shopify SDK dependency.
 * Maps to the correct Shopify mutation based on discount value type and code type:
 * - percentage/fixed_amount + static/dynamic -> discountCodeBasicCreate
 * - free_shipping + static/dynamic -> discountCodeFreeShippingCreate
 * - bxgy + static/dynamic -> discountCodeBxgyCreate
 * - percentage/fixed_amount + auto_apply -> discountAutomaticBasicCreate
 * - free_shipping + auto_apply -> discountAutomaticFreeShippingCreate
 * - bxgy + auto_apply -> discountAutomaticBxgyCreate
 *
 * @example
 * ```ts
 * const adapter = new ShopifyAdapter({
 *   shop: "my-store.myshopify.com",
 *   accessToken: "shpat_...",
 * });
 *
 * const result = await adapter.create(incentive);
 * ```
 */
export class ShopifyAdapter implements PlatformAdapter<ShopifyDiscount> {
  readonly platform = "shopify";

  private readonly shop: string;
  private readonly accessToken: string;
  private readonly apiVersion: string;

  /** Overridable fetch for testing. */
  public fetchFn: typeof fetch = globalThis.fetch;

  constructor(config: ShopifyAdapterConfig) {
    this.shop = config.shop;
    this.accessToken = config.accessToken;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
  }

  // ---------------------------------------------------------------------------
  // GraphQL transport
  // ---------------------------------------------------------------------------

  private get endpoint(): string {
    return `https://${this.shop}/admin/api/${this.apiVersion}/graphql.json`;
  }

  private async graphql<T>(
    query: string,
    variables: Record<string, unknown>,
  ): Promise<ShopifyGraphQLResponse<T>> {
    const response = await this.fetchFn(this.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": this.accessToken,
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) {
      throw new PlatformError(
        `Shopify API returned ${response.status}: ${response.statusText}`,
        "shopify",
        response.status,
      );
    }

    return (await response.json()) as ShopifyGraphQLResponse<T>;
  }

  private handleGraphQLErrors<T>(
    result: ShopifyGraphQLResponse<T>,
  ): void {
    if (result.errors && result.errors.length > 0) {
      throw new PlatformError(
        result.errors.map((e) => e.message).join("; "),
        "shopify",
      );
    }
  }

  private handleUserErrors(userErrors: ShopifyUserError[]): void {
    if (userErrors.length > 0) {
      throw new PlatformError(
        userErrors.map((e) => e.message).join("; "),
        "shopify",
      );
    }
  }

  // ---------------------------------------------------------------------------
  // CRUD operations
  // ---------------------------------------------------------------------------

  async create(incentive: Incentive): Promise<PlatformResult<ShopifyDiscount>> {
    try {
      const isAutomatic = incentive.code.type === "auto_apply";
      const { query, variables, resultKey } = this.buildCreateMutation(incentive, isAutomatic);

      const result = await this.graphql<Record<string, unknown>>(query, variables);
      this.handleGraphQLErrors(result);

      const mutationResult = result.data?.[resultKey] as
        | { codeDiscountNode?: { id: string; codeDiscount: unknown }; automaticDiscountNode?: { id: string; automaticDiscount: unknown }; userErrors: ShopifyUserError[] }
        | undefined;

      if (!mutationResult) {
        return {
          success: false,
          error: new PlatformError("No data returned from Shopify", "shopify"),
        };
      }

      this.handleUserErrors(mutationResult.userErrors);

      const node = mutationResult.codeDiscountNode ?? mutationResult.automaticDiscountNode;
      if (!node) {
        return {
          success: false,
          error: new PlatformError("No discount node returned", "shopify"),
        };
      }

      const shopifyDiscount = this.fromNormalized(incentive);
      shopifyDiscount.id = node.id;

      return { success: true, data: shopifyDiscount };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "shopify",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async read(id: string): Promise<PlatformResult<ShopifyDiscount>> {
    try {
      const isAutomatic = id.includes("DiscountAutomatic");
      const query = isAutomatic ? DISCOUNT_AUTOMATIC_NODE_QUERY : DISCOUNT_CODE_NODE_QUERY;
      const result = await this.graphql<Record<string, unknown>>(query, { id });
      this.handleGraphQLErrors(result);

      const nodeKey = isAutomatic ? "automaticDiscountNode" : "codeDiscountNode";
      const node = result.data?.[nodeKey] as Record<string, unknown> | undefined;

      if (!node) {
        return {
          success: false,
          error: new PlatformError(`Discount ${id} not found`, "shopify", 404),
        };
      }

      const discount = this.parseDiscountNode(node, isAutomatic);
      return { success: true, data: discount };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "shopify",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async update(
    id: string,
    incentive: Incentive,
  ): Promise<PlatformResult<ShopifyDiscount>> {
    try {
      const isAutomatic = id.includes("DiscountAutomatic");
      const { query, variables, resultKey } = this.buildUpdateMutation(
        id,
        incentive,
        isAutomatic,
      );

      const result = await this.graphql<Record<string, unknown>>(query, variables);
      this.handleGraphQLErrors(result);

      const mutationResult = result.data?.[resultKey] as
        | { userErrors: ShopifyUserError[] }
        | undefined;

      if (mutationResult) {
        this.handleUserErrors(mutationResult.userErrors);
      }

      const shopifyDiscount = this.fromNormalized(incentive);
      shopifyDiscount.id = id;

      return { success: true, data: shopifyDiscount };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "shopify",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async delete(id: string): Promise<PlatformResult<boolean>> {
    try {
      const isAutomatic = id.includes("DiscountAutomatic");
      const query = isAutomatic ? DISCOUNT_AUTOMATIC_DELETE : DISCOUNT_CODE_DELETE;
      const result = await this.graphql<Record<string, unknown>>(query, { id });
      this.handleGraphQLErrors(result);

      const resultKey = isAutomatic
        ? "discountAutomaticDelete"
        : "discountCodeDelete";
      const mutationResult = result.data?.[resultKey] as
        | { userErrors: ShopifyUserError[] }
        | undefined;

      if (mutationResult) {
        this.handleUserErrors(mutationResult.userErrors);
      }

      return { success: true, data: true };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "shopify",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  async list(
    filters?: ListFilters,
  ): Promise<PlatformResult<ShopifyDiscount[]>> {
    try {
      const queryParts: string[] = [];
      if (filters?.status) {
        queryParts.push(`status:${filters.status.toUpperCase()}`);
      }
      if (filters?.createdAfter) {
        queryParts.push(`created_at:>'${filters.createdAfter.toISOString()}'`);
      }
      if (filters?.createdBefore) {
        queryParts.push(`created_at:<'${filters.createdBefore.toISOString()}'`);
      }

      const variables: Record<string, unknown> = {
        first: filters?.limit ?? 50,
        after: filters?.cursor ?? null,
        query: queryParts.length > 0 ? queryParts.join(" AND ") : null,
      };

      const result = await this.graphql<Record<string, unknown>>(
        DISCOUNT_NODES_LIST_QUERY,
        variables,
      );
      this.handleGraphQLErrors(result);

      const discountNodes = result.data?.["discountNodes"] as {
        nodes: Array<Record<string, unknown>>;
      } | undefined;

      if (!discountNodes?.nodes) {
        return { success: true, data: [] };
      }

      const discounts = discountNodes.nodes.map((node) => {
        const id = node["id"] as string;
        const isAutomatic = id.includes("DiscountAutomatic");
        return this.parseDiscountNode(node, isAutomatic);
      });

      return { success: true, data: discounts };
    } catch (error) {
      if (error instanceof PlatformError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new PlatformError(
          error instanceof Error ? error.message : "Unknown error",
          "shopify",
          undefined,
          { cause: error },
        ),
      };
    }
  }

  // ---------------------------------------------------------------------------
  // Normalization: Shopify -> Universal
  // ---------------------------------------------------------------------------

  toNormalized(shopifyDiscount: ShopifyDiscount): Incentive {
    // Recover original identity if preserved during fromNormalized round-trip
    const ext = shopifyDiscount.rawExtensions;
    const originalId = ext?.["_dk_id"] as string | undefined;
    const originalPlatformId = ext?.["_dk_platformId"] as string | undefined;
    const originalPlatform = ext?.["_dk_platform"] as string | undefined;

    // Build limit object, omitting undefined optional keys
    const limit: Record<string, unknown> = {};
    if (shopifyDiscount.usageLimit != null) {
      limit["totalUses"] = shopifyDiscount.usageLimit;
    }
    if (shopifyDiscount.appliesOncePerCustomer) {
      limit["usesPerCustomer"] = 1;
    }
    if (shopifyDiscount.combinesWith) {
      limit["combinesWith"] = {
        orderDiscounts: shopifyDiscount.combinesWith.orderDiscounts,
        productDiscounts: shopifyDiscount.combinesWith.productDiscounts,
        shippingDiscounts: shopifyDiscount.combinesWith.shippingDiscounts,
      };
    }

    // Build schedule object
    const schedule: Record<string, unknown> = {
      startsAt: shopifyDiscount.startsAt
        ? new Date(shopifyDiscount.startsAt)
        : new Date(),
    };
    if (shopifyDiscount.endsAt) {
      schedule["endsAt"] = new Date(shopifyDiscount.endsAt);
    }

    // Build subscription object
    const subscription: Record<string, unknown> = {
      appliesOnOneTimePurchase:
        shopifyDiscount.appliesOnOneTimePurchase ?? true,
      appliesOnSubscription:
        shopifyDiscount.appliesOnSubscription ?? false,
    };
    if (shopifyDiscount.recurringCycleLimit != null) {
      subscription["recurringCycleLimit"] = shopifyDiscount.recurringCycleLimit;
    }

    // Build extensions, stripping internal _dk_ keys
    let extensions: Record<string, unknown> | undefined;
    if (ext) {
      const cleanExt = { ...ext };
      delete cleanExt["_dk_id"];
      delete cleanExt["_dk_platformId"];
      delete cleanExt["_dk_platform"];
      if (Object.keys(cleanExt).length > 0) {
        extensions = { shopify: cleanExt };
      }
    }

    // Build the incentive, omitting undefined optional keys
    const incentive: Record<string, unknown> = {
      id: originalId ?? shopifyDiscount.id,
      title: shopifyDiscount.title,
      status: this.normalizeStatus(shopifyDiscount.status),
      value: this.normalizeValue(shopifyDiscount),
      scope: this.normalizeScope(shopifyDiscount),
      conditions: this.normalizeConditions(shopifyDiscount),
      limit,
      schedule,
      code: this.normalizeCode(shopifyDiscount),
      subscription,
    };

    // Only include platformId/platform if they have values
    if (originalId !== undefined) {
      // Round-trip: preserve original values exactly
      if (originalPlatformId !== undefined) {
        incentive["platformId"] = originalPlatformId;
      }
      if (originalPlatform !== undefined) {
        incentive["platform"] = originalPlatform;
      }
    } else {
      // Coming from a real Shopify API response
      incentive["platformId"] = shopifyDiscount.id;
      incentive["platform"] = "shopify";
    }

    if (extensions) {
      incentive["extensions"] = extensions;
    }

    return incentive as Incentive;
  }

  private normalizeStatus(
    status: string,
  ): "active" | "expired" | "scheduled" | "draft" {
    switch (status.toUpperCase()) {
      case "ACTIVE":
        return "active";
      case "EXPIRED":
        return "expired";
      case "SCHEDULED":
        return "scheduled";
      default:
        return "draft";
    }
  }

  private normalizeValue(discount: ShopifyDiscount): Value {
    if (discount.discountType === "free_shipping") {
      return {
        type: "free_shipping" as const,
        maxShippingPrice: discount.maximumShippingPrice
          ? {
              amount: parseFloat(discount.maximumShippingPrice.amount),
              currency: discount.maximumShippingPrice.currencyCode,
            }
          : undefined,
      };
    }

    if (discount.discountType === "bxgy") {
      return {
        type: "bxgy" as const,
        customerBuys: {
          quantity: discount.customerBuys?.quantity ?? 1,
          items: this.extractItemIds(discount.customerBuys?.items),
        },
        customerGets: {
          quantity: discount.customerGets?.quantity ?? 1,
          items: this.extractItemIds(discount.customerGets?.items),
          discountValue: this.normalizeBxgyDiscountValue(
            discount.customerGets?.value,
          ),
        },
      };
    }

    if (discount.value) {
      if (discount.value.type === "percentage") {
        return {
          type: "percentage" as const,
          percentage: discount.value.percentage,
        };
      }
      if (discount.value.type === "fixed_amount") {
        return {
          type: "fixed_amount" as const,
          amount: parseFloat(discount.value.amount.amount),
          currency: discount.value.amount.currencyCode,
          appliesOnEachItem: discount.value.appliesOnEachItem,
        };
      }
    }

    // Fallback
    return { type: "percentage" as const, percentage: 0 };
  }

  private normalizeBxgyDiscountValue(
    value?: ShopifyCustomerGets["value"],
  ): { type: "percentage"; percentage: number } | { type: "fixed_amount"; amount: number; currency: string } {
    if (!value) {
      return { type: "percentage", percentage: 1.0 };
    }
    if (value.type === "percentage") {
      return { type: "percentage", percentage: value.percentage };
    }
    return {
      type: "fixed_amount",
      amount: parseFloat(value.amount.amount),
      currency: value.amount.currencyCode,
    };
  }

  private extractItemIds(items?: ShopifyDiscountItems): string[] | undefined {
    if (!items) return undefined;
    if (items.type === "all") return undefined;
    if (items.type === "products") return items.productIds;
    if (items.type === "collections") return items.collectionIds;
    if (items.type === "variants") return items.variantIds;
    return undefined;
  }

  private normalizeScope(discount: ShopifyDiscount): Scope {
    // BXGY discounts have their own items in customerBuys/customerGets;
    // the scope represents the overall discount target, which is always "all".
    if (discount.discountType === "bxgy") {
      return { type: "all" };
    }

    const items = discount.customerGets?.items;
    if (!items || items.type === "all") {
      return { type: "all" };
    }
    if (items.type === "products") {
      return { type: "products", ids: items.productIds };
    }
    if (items.type === "collections") {
      return { type: "collections", ids: items.collectionIds };
    }
    if (items.type === "variants") {
      return { type: "variants", ids: items.variantIds };
    }
    return { type: "all" };
  }

  private normalizeConditions(discount: ShopifyDiscount): Condition[] {
    const conditions: Condition[] = [];

    if (discount.minimumRequirement) {
      if (discount.minimumRequirement.type === "subtotal") {
        conditions.push({
          type: "minimum_subtotal",
          amount: parseFloat(
            discount.minimumRequirement.greaterThanOrEqualToSubtotal.amount,
          ),
          currency:
            discount.minimumRequirement.greaterThanOrEqualToSubtotal
              .currencyCode,
        });
      } else if (discount.minimumRequirement.type === "quantity") {
        conditions.push({
          type: "minimum_quantity",
          quantity:
            discount.minimumRequirement.greaterThanOrEqualToQuantity,
        });
      }
    }

    if (
      discount.customerSelection &&
      discount.customerSelection.type !== "all"
    ) {
      conditions.push({
        type: "customer_eligibility",
        eligibility: discount.customerSelection.type,
        ids: discount.customerSelection.ids,
      });
    }

    if (discount.countriesInShippingZones) {
      conditions.push({
        type: "country_restriction",
        mode: discount.countriesInShippingZones.includeRestOfWorld
          ? "exclude"
          : "include",
        countries: discount.countriesInShippingZones.countryCodes,
      });
    }

    return conditions;
  }

  private normalizeCode(
    discount: ShopifyDiscount,
  ): { type: "static" | "dynamic" | "auto_apply"; code?: string; prefix?: string } {
    if (discount.isAutomatic) {
      return { type: "auto_apply" };
    }
    const code = discount.codes?.[0]?.code;
    return { type: "static", code };
  }

  // ---------------------------------------------------------------------------
  // Normalization: Universal -> Shopify
  // ---------------------------------------------------------------------------

  fromNormalized(incentive: Incentive): ShopifyDiscount {
    const isAutomatic = incentive.code.type === "auto_apply";
    const discountType = this.getDiscountType(incentive.value);

    // Preserve original incentive identity in rawExtensions for lossless round-trip
    const existingExtensions = (incentive.extensions?.["shopify"] as Record<string, unknown>) ?? {};
    const rawExtensions: Record<string, unknown> = {
      ...existingExtensions,
      _dk_id: incentive.id,
      _dk_platformId: incentive.platformId,
      _dk_platform: incentive.platform,
    };

    const discount: ShopifyDiscount = {
      id: incentive.platformId ?? "",
      title: incentive.title,
      status: this.denormalizeStatus(incentive.status),
      discountType,
      isAutomatic,
      startsAt: incentive.schedule.startsAt.toISOString(),
      endsAt: incentive.schedule.endsAt?.toISOString(),
      combinesWith: incentive.limit.combinesWith,
      usageLimit: incentive.limit.totalUses,
      appliesOncePerCustomer: incentive.limit.usesPerCustomer === 1,
      appliesOnOneTimePurchase: incentive.subscription.appliesOnOneTimePurchase,
      appliesOnSubscription: incentive.subscription.appliesOnSubscription,
      recurringCycleLimit: incentive.subscription.recurringCycleLimit,
      rawExtensions,
    };

    // Code
    if (!isAutomatic) {
      discount.codes = incentive.code.code
        ? [{ code: incentive.code.code }]
        : undefined;
    }

    // Value
    if (discountType === "percentage" && incentive.value.type === "percentage") {
      discount.value = {
        type: "percentage",
        percentage: incentive.value.percentage,
      };
    } else if (
      discountType === "fixed_amount" &&
      incentive.value.type === "fixed_amount"
    ) {
      discount.value = {
        type: "fixed_amount",
        amount: {
          amount: incentive.value.amount.toString(),
          currencyCode: incentive.value.currency,
        },
        appliesOnEachItem: incentive.value.appliesOnEachItem,
      };
    } else if (
      discountType === "free_shipping" &&
      incentive.value.type === "free_shipping"
    ) {
      if (incentive.value.maxShippingPrice) {
        discount.maximumShippingPrice = {
          amount: incentive.value.maxShippingPrice.amount.toString(),
          currencyCode: incentive.value.maxShippingPrice.currency,
        };
      }
    } else if (discountType === "bxgy" && incentive.value.type === "bxgy") {
      discount.customerBuys = {
        items: this.denormalizeBxgyItems(incentive.value.customerBuys.items),
        quantity: incentive.value.customerBuys.quantity,
      };
      discount.customerGets = {
        items: this.denormalizeBxgyItems(incentive.value.customerGets.items),
        value: this.denormalizeBxgyDiscountValue(
          incentive.value.customerGets.discountValue,
        ),
        quantity: incentive.value.customerGets.quantity,
      };
    }

    // Scope -> customerGets items (for non-BXGY)
    if (discountType !== "bxgy") {
      const items = this.denormalizeScope(incentive.scope);
      if (!discount.customerGets) {
        discount.customerGets = {
          items,
          value: discount.value ?? { type: "percentage", percentage: 0 },
        };
      } else {
        discount.customerGets.items = items;
      }
    }

    // Conditions
    this.denormalizeConditions(incentive.conditions, discount);

    return discount;
  }

  private getDiscountType(
    value: Value,
  ): "percentage" | "fixed_amount" | "free_shipping" | "bxgy" {
    return value.type;
  }

  private denormalizeStatus(status: string): string {
    switch (status) {
      case "active":
        return "ACTIVE";
      case "expired":
        return "EXPIRED";
      case "scheduled":
        return "SCHEDULED";
      default:
        return "DRAFT";
    }
  }

  private denormalizeScope(scope: Scope): ShopifyDiscountItems {
    switch (scope.type) {
      case "all":
        return { type: "all" };
      case "products":
        return { type: "products", productIds: scope.ids };
      case "collections":
        return { type: "collections", collectionIds: scope.ids };
      case "variants":
        return { type: "variants", variantIds: scope.ids };
    }
  }

  private denormalizeBxgyItems(
    items?: string[],
  ): ShopifyDiscountItems {
    if (!items || items.length === 0) {
      return { type: "all" };
    }
    // Infer type from GID format
    if (items[0]?.includes("Collection")) {
      return { type: "collections", collectionIds: items };
    }
    if (items[0]?.includes("Variant")) {
      return { type: "variants", variantIds: items };
    }
    return { type: "products", productIds: items };
  }

  private denormalizeBxgyDiscountValue(
    value: { type: "percentage"; percentage: number } | { type: "fixed_amount"; amount: number; currency: string },
  ): ShopifyCustomerGets["value"] {
    if (value.type === "percentage") {
      return { type: "percentage", percentage: value.percentage };
    }
    return {
      type: "fixed_amount",
      amount: {
        amount: value.amount.toString(),
        currencyCode: value.currency,
      },
    };
  }

  private denormalizeConditions(
    conditions: Condition[],
    discount: ShopifyDiscount,
  ): void {
    for (const condition of conditions) {
      switch (condition.type) {
        case "minimum_subtotal":
          discount.minimumRequirement = {
            type: "subtotal",
            greaterThanOrEqualToSubtotal: {
              amount: condition.amount.toString(),
              currencyCode: condition.currency,
            },
          };
          break;
        case "minimum_quantity":
          discount.minimumRequirement = {
            type: "quantity",
            greaterThanOrEqualToQuantity: condition.quantity,
          };
          break;
        case "customer_eligibility":
          if (condition.eligibility !== "all") {
            discount.customerSelection = {
              type: condition.eligibility,
              ids: condition.ids,
            };
          }
          break;
        case "country_restriction":
          discount.countriesInShippingZones = {
            countryCodes: condition.countries,
            includeRestOfWorld: condition.mode === "exclude",
          };
          break;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  validateCapabilities(incentive: Incentive): ValidationResult {
    // Shopify supports all features in the universal model
    void incentive;
    return { valid: true, warnings: [], errors: [] };
  }

  // ---------------------------------------------------------------------------
  // Mutation builders
  // ---------------------------------------------------------------------------

  private buildCreateMutation(
    incentive: Incentive,
    isAutomatic: boolean,
  ): { query: string; variables: Record<string, unknown>; resultKey: string } {
    const discountType = this.getDiscountType(incentive.value);

    if (isAutomatic) {
      return this.buildAutoCreateMutation(incentive, discountType);
    }
    return this.buildCodeCreateMutation(incentive, discountType);
  }

  private buildCodeCreateMutation(
    incentive: Incentive,
    discountType: string,
  ): { query: string; variables: Record<string, unknown>; resultKey: string } {
    const baseInput = this.buildBaseCodeInput(incentive);

    switch (discountType) {
      case "free_shipping": {
        const input = {
          ...baseInput,
          destination: { all: true },
          maximumShippingPrice:
            incentive.value.type === "free_shipping" &&
            incentive.value.maxShippingPrice
              ? incentive.value.maxShippingPrice.amount.toString()
              : undefined,
        };
        return {
          query: DISCOUNT_CODE_FREE_SHIPPING_CREATE,
          variables: { freeShippingCodeDiscount: input },
          resultKey: "discountCodeFreeShippingCreate",
        };
      }
      case "bxgy": {
        const input = {
          ...baseInput,
          customerBuys: this.buildBxgyCustomerBuysInput(incentive),
          customerGets: this.buildBxgyCustomerGetsInput(incentive),
          usesPerOrderLimit: incentive.limit.usesPerCustomer,
        };
        return {
          query: DISCOUNT_CODE_BXGY_CREATE,
          variables: { bxgyCodeDiscount: input },
          resultKey: "discountCodeBxgyCreate",
        };
      }
      default: {
        // percentage or fixed_amount
        const input = {
          ...baseInput,
          customerGets: this.buildCustomerGetsInput(incentive),
          minimumRequirement: this.buildMinimumRequirementInput(incentive),
          appliesOnOneTimePurchase:
            incentive.subscription.appliesOnOneTimePurchase,
          appliesOnSubscription: incentive.subscription.appliesOnSubscription,
          recurringCycleLimit: incentive.subscription.recurringCycleLimit,
        };
        return {
          query: DISCOUNT_CODE_BASIC_CREATE,
          variables: { basicCodeDiscount: input },
          resultKey: "discountCodeBasicCreate",
        };
      }
    }
  }

  private buildAutoCreateMutation(
    incentive: Incentive,
    discountType: string,
  ): { query: string; variables: Record<string, unknown>; resultKey: string } {
    const baseInput = this.buildBaseAutoInput(incentive);

    switch (discountType) {
      case "free_shipping": {
        const input = {
          ...baseInput,
          destination: { all: true },
          maximumShippingPrice:
            incentive.value.type === "free_shipping" &&
            incentive.value.maxShippingPrice
              ? incentive.value.maxShippingPrice.amount.toString()
              : undefined,
        };
        return {
          query: DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE,
          variables: { freeShippingAutomaticDiscount: input },
          resultKey: "discountAutomaticFreeShippingCreate",
        };
      }
      case "bxgy": {
        const input = {
          ...baseInput,
          customerBuys: this.buildBxgyCustomerBuysInput(incentive),
          customerGets: this.buildBxgyCustomerGetsInput(incentive),
          usesPerOrderLimit: incentive.limit.usesPerCustomer,
        };
        return {
          query: DISCOUNT_AUTOMATIC_BXGY_CREATE,
          variables: { automaticBxgyDiscount: input },
          resultKey: "discountAutomaticBxgyCreate",
        };
      }
      default: {
        const input = {
          ...baseInput,
          customerGets: this.buildCustomerGetsInput(incentive),
          minimumRequirement: this.buildMinimumRequirementInput(incentive),
        };
        return {
          query: DISCOUNT_AUTOMATIC_BASIC_CREATE,
          variables: { automaticBasicDiscount: input },
          resultKey: "discountAutomaticBasicCreate",
        };
      }
    }
  }

  private buildUpdateMutation(
    id: string,
    incentive: Incentive,
    isAutomatic: boolean,
  ): { query: string; variables: Record<string, unknown>; resultKey: string } {
    const discountType = this.getDiscountType(incentive.value);

    if (isAutomatic) {
      return this.buildAutoUpdateMutation(id, incentive, discountType);
    }
    return this.buildCodeUpdateMutation(id, incentive, discountType);
  }

  private buildCodeUpdateMutation(
    id: string,
    incentive: Incentive,
    discountType: string,
  ): { query: string; variables: Record<string, unknown>; resultKey: string } {
    const baseInput = this.buildBaseCodeInput(incentive);

    switch (discountType) {
      case "free_shipping":
        return {
          query: DISCOUNT_CODE_FREE_SHIPPING_UPDATE,
          variables: { id, freeShippingCodeDiscount: baseInput },
          resultKey: "discountCodeFreeShippingUpdate",
        };
      case "bxgy": {
        const input = {
          ...baseInput,
          customerBuys: this.buildBxgyCustomerBuysInput(incentive),
          customerGets: this.buildBxgyCustomerGetsInput(incentive),
        };
        return {
          query: DISCOUNT_CODE_BXGY_UPDATE,
          variables: { id, bxgyCodeDiscount: input },
          resultKey: "discountCodeBxgyUpdate",
        };
      }
      default: {
        const input = {
          ...baseInput,
          customerGets: this.buildCustomerGetsInput(incentive),
          minimumRequirement: this.buildMinimumRequirementInput(incentive),
        };
        return {
          query: DISCOUNT_CODE_BASIC_UPDATE,
          variables: { id, basicCodeDiscount: input },
          resultKey: "discountCodeBasicUpdate",
        };
      }
    }
  }

  private buildAutoUpdateMutation(
    id: string,
    incentive: Incentive,
    discountType: string,
  ): { query: string; variables: Record<string, unknown>; resultKey: string } {
    const baseInput = this.buildBaseAutoInput(incentive);

    switch (discountType) {
      case "free_shipping":
        return {
          query: DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE,
          variables: { id, freeShippingAutomaticDiscount: baseInput },
          resultKey: "discountAutomaticFreeShippingUpdate",
        };
      case "bxgy": {
        const input = {
          ...baseInput,
          customerBuys: this.buildBxgyCustomerBuysInput(incentive),
          customerGets: this.buildBxgyCustomerGetsInput(incentive),
        };
        return {
          query: DISCOUNT_AUTOMATIC_BXGY_UPDATE,
          variables: { id, automaticBxgyDiscount: input },
          resultKey: "discountAutomaticBxgyUpdate",
        };
      }
      default: {
        const input = {
          ...baseInput,
          customerGets: this.buildCustomerGetsInput(incentive),
          minimumRequirement: this.buildMinimumRequirementInput(incentive),
        };
        return {
          query: DISCOUNT_AUTOMATIC_BASIC_UPDATE,
          variables: { id, automaticBasicDiscount: input },
          resultKey: "discountAutomaticBasicUpdate",
        };
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Input builders
  // ---------------------------------------------------------------------------

  private buildBaseCodeInput(
    incentive: Incentive,
  ): Record<string, unknown> {
    return {
      title: incentive.title,
      code: incentive.code.code ?? incentive.title.toUpperCase().replace(/\s+/g, ""),
      startsAt: incentive.schedule.startsAt.toISOString(),
      endsAt: incentive.schedule.endsAt?.toISOString() ?? null,
      usageLimit: incentive.limit.totalUses ?? null,
      appliesOncePerCustomer: incentive.limit.usesPerCustomer === 1,
      combinesWith: incentive.limit.combinesWith
        ? {
            orderDiscounts: incentive.limit.combinesWith.orderDiscounts,
            productDiscounts: incentive.limit.combinesWith.productDiscounts,
            shippingDiscounts: incentive.limit.combinesWith.shippingDiscounts,
          }
        : undefined,
      customerSelection: this.buildCustomerSelectionInput(incentive),
    };
  }

  private buildBaseAutoInput(
    incentive: Incentive,
  ): Record<string, unknown> {
    return {
      title: incentive.title,
      startsAt: incentive.schedule.startsAt.toISOString(),
      endsAt: incentive.schedule.endsAt?.toISOString() ?? null,
      combinesWith: incentive.limit.combinesWith
        ? {
            orderDiscounts: incentive.limit.combinesWith.orderDiscounts,
            productDiscounts: incentive.limit.combinesWith.productDiscounts,
            shippingDiscounts: incentive.limit.combinesWith.shippingDiscounts,
          }
        : undefined,
    };
  }

  private buildCustomerGetsInput(
    incentive: Incentive,
  ): Record<string, unknown> {
    const items = this.buildItemsInput(incentive.scope);
    let value: Record<string, unknown>;

    if (incentive.value.type === "percentage") {
      value = {
        discountOnQuantity: {
          quantity: "1",
          effect: { percentage: incentive.value.percentage },
        },
      };
      // Simpler form for basic discounts
      value = { percentage: incentive.value.percentage };
    } else if (incentive.value.type === "fixed_amount") {
      value = {
        discountAmount: {
          amount: incentive.value.amount,
          appliesOnEachItem: incentive.value.appliesOnEachItem ?? false,
        },
      };
    } else {
      value = { percentage: 0 };
    }

    return { items, value };
  }

  private buildBxgyCustomerBuysInput(
    incentive: Incentive,
  ): Record<string, unknown> | undefined {
    if (incentive.value.type !== "bxgy") return undefined;
    const buys = incentive.value.customerBuys;
    return {
      items: this.buildBxgyItemsInput(buys.items),
      value: { quantity: buys.quantity.toString() },
    };
  }

  private buildBxgyCustomerGetsInput(
    incentive: Incentive,
  ): Record<string, unknown> | undefined {
    if (incentive.value.type !== "bxgy") return undefined;
    const gets = incentive.value.customerGets;

    let effect: Record<string, unknown>;
    if (gets.discountValue.type === "percentage") {
      effect = { percentage: gets.discountValue.percentage };
    } else {
      effect = {
        discountAmount: {
          amount: gets.discountValue.amount,
          currencyCode: gets.discountValue.currency,
        },
      };
    }

    return {
      items: this.buildBxgyItemsInput(gets.items),
      value: {
        discountOnQuantity: {
          quantity: gets.quantity.toString(),
          effect,
        },
      },
    };
  }

  private buildItemsInput(
    scope: Scope,
  ): Record<string, unknown> {
    switch (scope.type) {
      case "all":
        return { all: true };
      case "products":
        return { products: { productsToAdd: scope.ids } };
      case "collections":
        return { collections: { add: scope.ids } };
      case "variants":
        return { products: { productVariantsToAdd: scope.ids } };
    }
  }

  private buildBxgyItemsInput(
    items?: string[],
  ): Record<string, unknown> {
    if (!items || items.length === 0) {
      return { all: true };
    }
    if (items[0]?.includes("Collection")) {
      return { collections: { add: items } };
    }
    return { products: { productsToAdd: items } };
  }

  private buildMinimumRequirementInput(
    incentive: Incentive,
  ): Record<string, unknown> | undefined {
    const subtotalCondition = incentive.conditions.find(
      (c) => c.type === "minimum_subtotal",
    );
    const quantityCondition = incentive.conditions.find(
      (c) => c.type === "minimum_quantity",
    );

    if (subtotalCondition && subtotalCondition.type === "minimum_subtotal") {
      return {
        subtotal: {
          greaterThanOrEqualToSubtotal: subtotalCondition.amount,
        },
      };
    }

    if (quantityCondition && quantityCondition.type === "minimum_quantity") {
      return {
        quantity: {
          greaterThanOrEqualToQuantity: quantityCondition.quantity.toString(),
        },
      };
    }

    return undefined;
  }

  private buildCustomerSelectionInput(
    incentive: Incentive,
  ): Record<string, unknown> {
    const eligibilityCondition = incentive.conditions.find(
      (c) => c.type === "customer_eligibility",
    );

    if (
      eligibilityCondition &&
      eligibilityCondition.type === "customer_eligibility" &&
      eligibilityCondition.eligibility !== "all"
    ) {
      if (eligibilityCondition.eligibility === "segments") {
        return {
          customerSegments: {
            add: eligibilityCondition.ids ?? [],
          },
        };
      }
      return {
        customers: {
          add: eligibilityCondition.ids ?? [],
        },
      };
    }

    return { all: true };
  }

  // ---------------------------------------------------------------------------
  // Response parsing
  // ---------------------------------------------------------------------------

  private parseDiscountNode(
    node: Record<string, unknown>,
    isAutomatic: boolean,
  ): ShopifyDiscount {
    const id = node["id"] as string;
    const discountKey = isAutomatic ? "automaticDiscount" : "codeDiscount";
    const discountData =
      (node[discountKey] as Record<string, unknown> | undefined) ??
      (node["discount"] as Record<string, unknown> | undefined) ??
      {};
    const typeName = (discountData["__typename"] as string) ?? "";

    const discount: ShopifyDiscount = {
      id,
      title: (discountData["title"] as string) ?? "",
      status: (discountData["status"] as string) ?? "ACTIVE",
      discountType: this.inferDiscountType(typeName),
      isAutomatic,
      startsAt: discountData["startsAt"] as string | undefined,
      endsAt: discountData["endsAt"] as string | undefined,
      usageLimit: discountData["usageLimit"] as number | undefined,
      appliesOncePerCustomer: discountData["appliesOncePerCustomer"] as boolean | undefined,
      combinesWith: discountData["combinesWith"] as ShopifyCombinesWith | undefined,
      appliesOnOneTimePurchase: discountData["appliesOnOneTimePurchase"] as boolean | undefined,
      appliesOnSubscription: discountData["appliesOnSubscription"] as boolean | undefined,
      recurringCycleLimit: discountData["recurringCycleLimit"] as number | undefined,
    };

    // Parse codes
    const codesData = discountData["codes"] as { nodes?: Array<{ code: string }> } | undefined;
    if (codesData?.nodes) {
      discount.codes = codesData.nodes;
    }

    // Parse value from customerGets
    const customerGets = discountData["customerGets"] as Record<string, unknown> | undefined;
    if (customerGets) {
      const getsValue = customerGets["value"] as Record<string, unknown> | undefined;
      if (getsValue) {
        if ("percentage" in getsValue) {
          discount.value = {
            type: "percentage",
            percentage: getsValue["percentage"] as number,
          };
        } else if ("amount" in getsValue) {
          const amount = getsValue["amount"] as ShopifyMoneyV2;
          discount.value = {
            type: "fixed_amount",
            amount,
            appliesOnEachItem: getsValue["appliesOnEachItem"] as boolean | undefined,
          };
        }
      }

      // Parse items for scope
      const items = customerGets["items"] as Record<string, unknown> | undefined;
      if (items) {
        discount.customerGets = {
          items: this.parseDiscountItems(items),
          value: discount.value ?? { type: "percentage", percentage: 0 },
        };
      }
    }

    // Parse BXGY
    const customerBuys = discountData["customerBuys"] as Record<string, unknown> | undefined;
    if (customerBuys) {
      const buyItems = customerBuys["items"] as Record<string, unknown> | undefined;
      const buyValue = customerBuys["value"] as Record<string, unknown> | undefined;
      discount.customerBuys = {
        items: buyItems ? this.parseDiscountItems(buyItems) : { type: "all" },
        quantity: buyValue?.["quantity"] ? Number(buyValue["quantity"]) : undefined,
      };
    }

    // Parse minimum requirement
    const minimumReq = discountData["minimumRequirement"] as Record<string, unknown> | undefined;
    if (minimumReq) {
      if ("greaterThanOrEqualToSubtotal" in minimumReq) {
        discount.minimumRequirement = {
          type: "subtotal",
          greaterThanOrEqualToSubtotal: minimumReq["greaterThanOrEqualToSubtotal"] as ShopifyMoneyV2,
        };
      } else if ("greaterThanOrEqualToQuantity" in minimumReq) {
        discount.minimumRequirement = {
          type: "quantity",
          greaterThanOrEqualToQuantity: minimumReq["greaterThanOrEqualToQuantity"] as number,
        };
      }
    }

    // Parse maximum shipping price
    if (discountData["maximumShippingPrice"]) {
      discount.maximumShippingPrice = discountData["maximumShippingPrice"] as ShopifyMoneyV2;
    }

    // Parse customer selection
    const customerSelection = discountData["customerSelection"] as Record<string, unknown> | undefined;
    if (customerSelection) {
      if ("allCustomers" in customerSelection) {
        discount.customerSelection = { type: "all" };
      } else if ("segments" in customerSelection) {
        const segments = customerSelection["segments"] as Array<{ id: string }>;
        discount.customerSelection = {
          type: "segments",
          ids: segments.map((s) => s.id),
        };
      } else if ("customers" in customerSelection) {
        const customers = customerSelection["customers"] as Array<{ id: string }>;
        discount.customerSelection = {
          type: "specific",
          ids: customers.map((c) => c.id),
        };
      }
    }

    // Parse countries
    const destSelection = discountData["destinationSelection"] as Record<string, unknown> | undefined;
    if (destSelection) {
      if ("countries" in destSelection) {
        discount.countriesInShippingZones = {
          countryCodes: destSelection["countries"] as string[],
          includeRestOfWorld: (destSelection["includeRestOfWorld"] as boolean) ?? false,
        };
      }
    }

    return discount;
  }

  private parseDiscountItems(items: Record<string, unknown>): ShopifyDiscountItems {
    if ("allItems" in items) {
      return { type: "all" };
    }
    if ("products" in items) {
      const products = items["products"] as { nodes?: Array<{ id: string }> };
      return {
        type: "products",
        productIds: products.nodes?.map((p) => p.id) ?? [],
      };
    }
    if ("collections" in items) {
      const collections = items["collections"] as { nodes?: Array<{ id: string }> };
      return {
        type: "collections",
        collectionIds: collections.nodes?.map((c) => c.id) ?? [],
      };
    }
    return { type: "all" };
  }

  private inferDiscountType(
    typeName: string,
  ): "percentage" | "fixed_amount" | "free_shipping" | "bxgy" {
    if (typeName.includes("FreeShipping")) return "free_shipping";
    if (typeName.includes("Bxgy")) return "bxgy";
    // Basic can be percentage or fixed — will be resolved from value
    return "percentage";
  }
}
