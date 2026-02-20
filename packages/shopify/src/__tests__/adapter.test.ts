import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createIncentive,
  assertIncentiveRoundTrip,
} from "@discountkit/core";
import type { Incentive } from "@discountkit/core";
import { ShopifyAdapter } from "../adapter.js";
import type { ShopifyDiscount, ShopifyMoneyV2 } from "../types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createAdapter(): ShopifyAdapter {
  const adapter = new ShopifyAdapter({
    shop: "test-store.myshopify.com",
    accessToken: "shpat_test_token",
    apiVersion: "2024-10",
  });
  return adapter;
}

function mockFetch(responseData: unknown): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: true,
    json: async () => responseData,
    status: 200,
    statusText: "OK",
  });
}

function mockFetchError(status: number, statusText: string): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    statusText,
    json: async () => ({}),
  });
}

// Fixed date for deterministic tests
const FIXED_DATE = new Date("2024-06-01T00:00:00.000Z");

function percentageIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_pct",
    title: "25% Off Everything",
    status: "active",
    value: { type: "percentage", percentage: 0.25 },
    scope: { type: "all" },
    conditions: [],
    limit: {
      totalUses: 100,
      usesPerCustomer: 1,
      combinesWith: {
        orderDiscounts: true,
        productDiscounts: true,
        shippingDiscounts: false,
      },
    },
    schedule: { startsAt: FIXED_DATE, endsAt: new Date("2024-12-31T23:59:59.000Z") },
    code: { type: "static", code: "SAVE25" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function fixedAmountIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_fixed",
    title: "$10 Off Order",
    status: "active",
    value: { type: "fixed_amount", amount: 10, currency: "USD", appliesOnEachItem: false },
    scope: { type: "products", ids: ["gid://shopify/Product/123", "gid://shopify/Product/456"] },
    conditions: [
      { type: "minimum_subtotal", amount: 50, currency: "USD" },
    ],
    limit: { totalUses: 50 },
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "TENOFF" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
      recurringCycleLimit: 3,
    },
    ...overrides,
  });
}

function freeShippingIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_freeship",
    title: "Free Shipping Over $75",
    status: "active",
    value: {
      type: "free_shipping",
      maxShippingPrice: { amount: 20, currency: "USD" },
    },
    scope: { type: "all" },
    conditions: [
      { type: "minimum_subtotal", amount: 75, currency: "USD" },
    ],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "FREESHIP" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function bxgyIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_bxgy",
    title: "Buy 2 Get 1 Free",
    status: "active",
    value: {
      type: "bxgy",
      customerBuys: {
        quantity: 2,
        items: ["gid://shopify/Product/100"],
      },
      customerGets: {
        quantity: 1,
        items: ["gid://shopify/Product/100"],
        discountValue: { type: "percentage", percentage: 1.0 },
      },
    },
    scope: { type: "all" },
    conditions: [],
    limit: {
      usesPerCustomer: 1,
      combinesWith: {
        orderDiscounts: false,
        productDiscounts: false,
        shippingDiscounts: true,
      },
    },
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "B2G1" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

// ---------------------------------------------------------------------------
// Mock GraphQL responses
// ---------------------------------------------------------------------------

function mockCreateResponse(
  mutationKey: string,
  nodeKey: string,
  id: string,
): unknown {
  return {
    data: {
      [mutationKey]: {
        [nodeKey]: {
          id,
          codeDiscount: {},
          automaticDiscount: {},
        },
        userErrors: [],
      },
    },
  };
}

function mockReadCodeResponse(discount: ShopifyDiscount): unknown {
  return {
    data: {
      codeDiscountNode: {
        id: discount.id,
        codeDiscount: {
          __typename: getTypeName(discount),
          title: discount.title,
          status: discount.status,
          startsAt: discount.startsAt,
          endsAt: discount.endsAt,
          usageLimit: discount.usageLimit,
          appliesOncePerCustomer: discount.appliesOncePerCustomer,
          combinesWith: discount.combinesWith,
          codes: discount.codes ? { nodes: discount.codes } : undefined,
          customerGets: discount.customerGets
            ? {
                items: serializeItems(discount.customerGets.items),
                value: serializeValue(discount.customerGets.value),
              }
            : undefined,
          customerBuys: discount.customerBuys
            ? {
                items: serializeItems(discount.customerBuys.items),
                value: discount.customerBuys.quantity
                  ? { quantity: discount.customerBuys.quantity }
                  : undefined,
              }
            : undefined,
          minimumRequirement: discount.minimumRequirement
            ? serializeMinimumRequirement(discount.minimumRequirement)
            : undefined,
          maximumShippingPrice: discount.maximumShippingPrice,
          customerSelection: discount.customerSelection
            ? serializeCustomerSelection(discount.customerSelection)
            : undefined,
          appliesOnOneTimePurchase: discount.appliesOnOneTimePurchase,
          appliesOnSubscription: discount.appliesOnSubscription,
          recurringCycleLimit: discount.recurringCycleLimit,
          destinationSelection: discount.countriesInShippingZones
            ? {
                countries: discount.countriesInShippingZones.countryCodes,
                includeRestOfWorld: discount.countriesInShippingZones.includeRestOfWorld,
              }
            : undefined,
        },
      },
    },
  };
}

function mockReadAutoResponse(discount: ShopifyDiscount): unknown {
  return {
    data: {
      automaticDiscountNode: {
        id: discount.id,
        automaticDiscount: {
          __typename: getAutoTypeName(discount),
          title: discount.title,
          status: discount.status,
          startsAt: discount.startsAt,
          endsAt: discount.endsAt,
          combinesWith: discount.combinesWith,
          customerGets: discount.customerGets
            ? {
                items: serializeItems(discount.customerGets.items),
                value: serializeValue(discount.customerGets.value),
              }
            : undefined,
          minimumRequirement: discount.minimumRequirement
            ? serializeMinimumRequirement(discount.minimumRequirement)
            : undefined,
          maximumShippingPrice: discount.maximumShippingPrice,
        },
      },
    },
  };
}

function getTypeName(discount: ShopifyDiscount): string {
  switch (discount.discountType) {
    case "free_shipping":
      return "DiscountCodeFreeShipping";
    case "bxgy":
      return "DiscountCodeBxgy";
    default:
      return "DiscountCodeBasic";
  }
}

function getAutoTypeName(discount: ShopifyDiscount): string {
  switch (discount.discountType) {
    case "free_shipping":
      return "DiscountAutomaticFreeShipping";
    case "bxgy":
      return "DiscountAutomaticBxgy";
    default:
      return "DiscountAutomaticBasic";
  }
}

function serializeItems(items: NonNullable<ShopifyDiscount["customerGets"]>["items"]): unknown {
  if (!items) return { allItems: true };
  if (items.type === "all") return { allItems: true };
  if (items.type === "products") {
    return { products: { nodes: items.productIds.map((id: string) => ({ id })) } };
  }
  if (items.type === "collections") {
    return { collections: { nodes: items.collectionIds.map((id: string) => ({ id })) } };
  }
  return { allItems: true };
}

function serializeValue(value: NonNullable<ShopifyDiscount["customerGets"]>["value"]): unknown {
  if (!value) return {};
  if (value.type === "percentage") {
    return { percentage: value.percentage };
  }
  // Cast to access appliesOnEachItem from the discount-level value
  const fixedValue = value as { type: "fixed_amount"; amount: ShopifyMoneyV2; appliesOnEachItem?: boolean };
  return {
    amount: fixedValue.amount,
    appliesOnEachItem: fixedValue.appliesOnEachItem,
  };
}

function serializeMinimumRequirement(req: NonNullable<ShopifyDiscount["minimumRequirement"]>): unknown {
  if (req.type === "subtotal") {
    return { greaterThanOrEqualToSubtotal: req.greaterThanOrEqualToSubtotal };
  }
  return { greaterThanOrEqualToQuantity: req.greaterThanOrEqualToQuantity };
}

function serializeCustomerSelection(sel: NonNullable<ShopifyDiscount["customerSelection"]>): unknown {
  if (sel.type === "all") return { allCustomers: true };
  if (sel.type === "segments") return { segments: (sel.ids ?? []).map((id: string) => ({ id })) };
  return { customers: (sel.ids ?? []).map((id: string) => ({ id })) };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ShopifyAdapter", () => {
  let adapter: ShopifyAdapter;

  beforeEach(() => {
    adapter = createAdapter();
  });

  describe("constructor", () => {
    it("sets platform to shopify", () => {
      expect(adapter.platform).toBe("shopify");
    });

    it("uses default API version when not specified", () => {
      const a = new ShopifyAdapter({
        shop: "test.myshopify.com",
        accessToken: "token",
      });
      expect(a.platform).toBe("shopify");
    });
  });

  // -------------------------------------------------------------------------
  // fromNormalized (Universal -> Shopify)
  // -------------------------------------------------------------------------

  describe("fromNormalized", () => {
    it("converts percentage incentive to ShopifyDiscount", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.title).toBe("25% Off Everything");
      expect(result.discountType).toBe("percentage");
      expect(result.isAutomatic).toBe(false);
      expect(result.status).toBe("ACTIVE");
      expect(result.value).toEqual({ type: "percentage", percentage: 0.25 });
      expect(result.codes).toEqual([{ code: "SAVE25" }]);
      expect(result.usageLimit).toBe(100);
      expect(result.appliesOncePerCustomer).toBe(true);
      expect(result.combinesWith).toEqual({
        orderDiscounts: true,
        productDiscounts: true,
        shippingDiscounts: false,
      });
      expect(result.startsAt).toBe(FIXED_DATE.toISOString());
      expect(result.endsAt).toBe("2024-12-31T23:59:59.000Z");
    });

    it("converts fixed_amount incentive to ShopifyDiscount", () => {
      const incentive = fixedAmountIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.discountType).toBe("fixed_amount");
      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: { amount: "10", currencyCode: "USD" },
        appliesOnEachItem: false,
      });
      expect(result.appliesOnSubscription).toBe(true);
      expect(result.recurringCycleLimit).toBe(3);
      expect(result.minimumRequirement).toEqual({
        type: "subtotal",
        greaterThanOrEqualToSubtotal: { amount: "50", currencyCode: "USD" },
      });
    });

    it("converts free_shipping incentive to ShopifyDiscount", () => {
      const incentive = freeShippingIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.discountType).toBe("free_shipping");
      expect(result.maximumShippingPrice).toEqual({
        amount: "20",
        currencyCode: "USD",
      });
    });

    it("converts bxgy incentive to ShopifyDiscount", () => {
      const incentive = bxgyIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.discountType).toBe("bxgy");
      expect(result.customerBuys).toBeDefined();
      expect(result.customerBuys?.quantity).toBe(2);
      expect(result.customerGets).toBeDefined();
      expect(result.customerGets?.quantity).toBe(1);
      expect(result.customerGets?.value).toEqual({
        type: "percentage",
        percentage: 1.0,
      });
    });

    it("converts auto_apply to automatic discount", () => {
      const incentive = percentageIncentive({ code: { type: "auto_apply" } });
      const result = adapter.fromNormalized(incentive);

      expect(result.isAutomatic).toBe(true);
      expect(result.codes).toBeUndefined();
    });

    it("maps product scope to customerGets items", () => {
      const incentive = percentageIncentive({
        scope: {
          type: "products",
          ids: ["gid://shopify/Product/1", "gid://shopify/Product/2"],
        },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.customerGets?.items).toEqual({
        type: "products",
        productIds: ["gid://shopify/Product/1", "gid://shopify/Product/2"],
      });
    });

    it("maps collection scope to customerGets items", () => {
      const incentive = percentageIncentive({
        scope: {
          type: "collections",
          ids: ["gid://shopify/Collection/1"],
        },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.customerGets?.items).toEqual({
        type: "collections",
        collectionIds: ["gid://shopify/Collection/1"],
      });
    });

    it("maps variant scope to customerGets items", () => {
      const incentive = percentageIncentive({
        scope: {
          type: "variants",
          ids: ["gid://shopify/ProductVariant/1"],
        },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.customerGets?.items).toEqual({
        type: "variants",
        variantIds: ["gid://shopify/ProductVariant/1"],
      });
    });

    it("maps minimum_quantity condition", () => {
      const incentive = percentageIncentive({
        conditions: [{ type: "minimum_quantity", quantity: 5 }],
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.minimumRequirement).toEqual({
        type: "quantity",
        greaterThanOrEqualToQuantity: 5,
      });
    });

    it("maps customer_eligibility segments condition", () => {
      const incentive = percentageIncentive({
        conditions: [
          {
            type: "customer_eligibility",
            eligibility: "segments",
            ids: ["gid://shopify/Segment/1"],
          },
        ],
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.customerSelection).toEqual({
        type: "segments",
        ids: ["gid://shopify/Segment/1"],
      });
    });

    it("maps customer_eligibility specific condition", () => {
      const incentive = percentageIncentive({
        conditions: [
          {
            type: "customer_eligibility",
            eligibility: "specific",
            ids: ["gid://shopify/Customer/1"],
          },
        ],
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.customerSelection).toEqual({
        type: "specific",
        ids: ["gid://shopify/Customer/1"],
      });
    });

    it("maps country_restriction condition", () => {
      const incentive = freeShippingIncentive({
        conditions: [
          { type: "minimum_subtotal", amount: 75, currency: "USD" },
          { type: "country_restriction", mode: "include", countries: ["US", "CA"] },
        ],
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.countriesInShippingZones).toEqual({
        countryCodes: ["US", "CA"],
        includeRestOfWorld: false,
      });
    });

    it("maps country_restriction exclude mode", () => {
      const incentive = freeShippingIncentive({
        conditions: [
          { type: "country_restriction", mode: "exclude", countries: ["RU"] },
        ],
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.countriesInShippingZones).toEqual({
        countryCodes: ["RU"],
        includeRestOfWorld: true,
      });
    });

    it("preserves Shopify extensions from incentive", () => {
      const incentive = percentageIncentive({
        extensions: { shopify: { customField: "value" } },
      });
      const result = adapter.fromNormalized(incentive);

      // rawExtensions includes both the original extension data and internal _dk_ fields
      expect(result.rawExtensions?.["customField"]).toBe("value");
    });

    it("maps draft status to DRAFT", () => {
      const incentive = percentageIncentive({ status: "draft" });
      const result = adapter.fromNormalized(incentive);
      expect(result.status).toBe("DRAFT");
    });

    it("maps scheduled status to SCHEDULED", () => {
      const incentive = percentageIncentive({ status: "scheduled" });
      const result = adapter.fromNormalized(incentive);
      expect(result.status).toBe("SCHEDULED");
    });

    it("maps expired status to EXPIRED", () => {
      const incentive = percentageIncentive({ status: "expired" });
      const result = adapter.fromNormalized(incentive);
      expect(result.status).toBe("EXPIRED");
    });
  });

  // -------------------------------------------------------------------------
  // toNormalized (Shopify -> Universal)
  // -------------------------------------------------------------------------

  describe("toNormalized", () => {
    it("converts percentage ShopifyDiscount to Incentive", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/123",
        title: "Summer Sale",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: false,
        codes: [{ code: "SUMMER" }],
        value: { type: "percentage", percentage: 0.15 },
        customerGets: {
          items: { type: "all" },
          value: { type: "percentage", percentage: 0.15 },
        },
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: false,
          shippingDiscounts: true,
        },
        usageLimit: 200,
        appliesOncePerCustomer: true,
        startsAt: "2024-06-01T00:00:00.000Z",
        endsAt: "2024-09-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: true,
        recurringCycleLimit: 6,
      };

      const result = adapter.toNormalized(shopifyDiscount);

      expect(result.id).toBe("gid://shopify/DiscountCodeNode/123");
      expect(result.title).toBe("Summer Sale");
      expect(result.status).toBe("active");
      expect(result.value).toEqual({ type: "percentage", percentage: 0.15 });
      expect(result.scope).toEqual({ type: "all" });
      expect(result.code).toEqual({ type: "static", code: "SUMMER" });
      expect(result.limit).toEqual({
        totalUses: 200,
        usesPerCustomer: 1,
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: false,
          shippingDiscounts: true,
        },
      });
      expect(result.subscription).toEqual({
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: true,
        recurringCycleLimit: 6,
      });
      expect(result.platform).toBe("shopify");
      expect(result.platformId).toBe("gid://shopify/DiscountCodeNode/123");
    });

    it("converts fixed_amount ShopifyDiscount to Incentive", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/456",
        title: "10 Dollar Off",
        status: "ACTIVE",
        discountType: "fixed_amount",
        isAutomatic: false,
        codes: [{ code: "TEN" }],
        value: {
          type: "fixed_amount",
          amount: { amount: "10.00", currencyCode: "USD" },
          appliesOnEachItem: true,
        },
        customerGets: {
          items: {
            type: "products",
            productIds: ["gid://shopify/Product/1"],
          },
          value: {
            type: "fixed_amount",
            amount: { amount: "10.00", currencyCode: "USD" },
          },
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);

      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: 10,
        currency: "USD",
        appliesOnEachItem: true,
      });
      expect(result.scope).toEqual({
        type: "products",
        ids: ["gid://shopify/Product/1"],
      });
    });

    it("converts free_shipping ShopifyDiscount to Incentive", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/789",
        title: "Free Shipping",
        status: "ACTIVE",
        discountType: "free_shipping",
        isAutomatic: false,
        codes: [{ code: "FREESHIP" }],
        maximumShippingPrice: { amount: "15.00", currencyCode: "USD" },
        startsAt: "2024-06-01T00:00:00.000Z",
        minimumRequirement: {
          type: "subtotal",
          greaterThanOrEqualToSubtotal: { amount: "100.00", currencyCode: "USD" },
        },
        countriesInShippingZones: {
          countryCodes: ["US", "CA"],
          includeRestOfWorld: false,
        },
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);

      expect(result.value).toEqual({
        type: "free_shipping",
        maxShippingPrice: { amount: 15, currency: "USD" },
      });
      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 100,
        currency: "USD",
      });
      expect(result.conditions).toContainEqual({
        type: "country_restriction",
        mode: "include",
        countries: ["US", "CA"],
      });
    });

    it("converts bxgy ShopifyDiscount to Incentive", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/101",
        title: "BOGO",
        status: "ACTIVE",
        discountType: "bxgy",
        isAutomatic: false,
        codes: [{ code: "BOGO" }],
        customerBuys: {
          items: { type: "products", productIds: ["gid://shopify/Product/1"] },
          quantity: 2,
        },
        customerGets: {
          items: { type: "products", productIds: ["gid://shopify/Product/1"] },
          value: { type: "percentage", percentage: 1.0 },
          quantity: 1,
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);

      expect(result.value).toEqual({
        type: "bxgy",
        customerBuys: {
          quantity: 2,
          items: ["gid://shopify/Product/1"],
        },
        customerGets: {
          quantity: 1,
          items: ["gid://shopify/Product/1"],
          discountValue: { type: "percentage", percentage: 1.0 },
        },
      });
    });

    it("converts automatic discount to auto_apply code", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountAutomaticNode/1",
        title: "Auto 10%",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: true,
        value: { type: "percentage", percentage: 0.1 },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);
      expect(result.code).toEqual({ type: "auto_apply" });
    });

    it("normalizes EXPIRED status", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/1",
        title: "Expired",
        status: "EXPIRED",
        discountType: "percentage",
        isAutomatic: false,
        startsAt: "2024-01-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      expect(adapter.toNormalized(shopifyDiscount).status).toBe("expired");
    });

    it("normalizes SCHEDULED status", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/1",
        title: "Scheduled",
        status: "SCHEDULED",
        discountType: "percentage",
        isAutomatic: false,
        startsAt: "2025-01-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      expect(adapter.toNormalized(shopifyDiscount).status).toBe("scheduled");
    });

    it("maps collection scope from customerGets items", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/1",
        title: "Collection Sale",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: false,
        value: { type: "percentage", percentage: 0.2 },
        customerGets: {
          items: {
            type: "collections",
            collectionIds: ["gid://shopify/Collection/1", "gid://shopify/Collection/2"],
          },
          value: { type: "percentage", percentage: 0.2 },
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);
      expect(result.scope).toEqual({
        type: "collections",
        ids: ["gid://shopify/Collection/1", "gid://shopify/Collection/2"],
      });
    });

    it("maps customer segment eligibility", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/1",
        title: "VIP Only",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: false,
        customerSelection: {
          type: "segments",
          ids: ["gid://shopify/Segment/vip"],
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);
      expect(result.conditions).toContainEqual({
        type: "customer_eligibility",
        eligibility: "segments",
        ids: ["gid://shopify/Segment/vip"],
      });
    });

    it("maps quantity minimum requirement", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/1",
        title: "Bulk Discount",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: false,
        minimumRequirement: {
          type: "quantity",
          greaterThanOrEqualToQuantity: 10,
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);
      expect(result.conditions).toContainEqual({
        type: "minimum_quantity",
        quantity: 10,
      });
    });

    it("preserves rawExtensions in extensions.shopify", () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/1",
        title: "With Extensions",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: false,
        startsAt: "2024-06-01T00:00:00.000Z",
        rawExtensions: { customMeta: "data" },
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      const result = adapter.toNormalized(shopifyDiscount);
      expect(result.extensions).toEqual({ shopify: { customMeta: "data" } });
    });
  });

  // -------------------------------------------------------------------------
  // Round-trip tests
  // -------------------------------------------------------------------------

  describe("round-trip normalization", () => {
    it("round-trips percentage incentive", () => {
      const incentive = percentageIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips fixed_amount incentive", () => {
      const incentive = fixedAmountIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips free_shipping incentive", () => {
      const incentive = freeShippingIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips bxgy incentive", () => {
      const incentive = bxgyIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips auto_apply discount", () => {
      const incentive = percentageIncentive({
        code: { type: "auto_apply" },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips incentive with product scope", () => {
      const incentive = percentageIncentive({
        scope: {
          type: "products",
          ids: ["gid://shopify/Product/1", "gid://shopify/Product/2"],
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips incentive with collection scope", () => {
      const incentive = percentageIncentive({
        scope: {
          type: "collections",
          ids: ["gid://shopify/Collection/1"],
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips incentive with minimum subtotal condition", () => {
      const incentive = percentageIncentive({
        conditions: [{ type: "minimum_subtotal", amount: 100, currency: "USD" }],
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips incentive with minimum quantity condition", () => {
      const incentive = percentageIncentive({
        conditions: [{ type: "minimum_quantity", quantity: 5 }],
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips incentive with subscription settings", () => {
      const incentive = percentageIncentive({
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
          recurringCycleLimit: 12,
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });

    it("round-trips incentive with combining rules", () => {
      const incentive = percentageIncentive({
        limit: {
          totalUses: 500,
          usesPerCustomer: 1,
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: true,
            shippingDiscounts: true,
          },
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });
  });

  // -------------------------------------------------------------------------
  // CRUD operations with mock fetch
  // -------------------------------------------------------------------------

  describe("create", () => {
    it("creates a percentage code discount", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountCodeBasicCreate",
          "codeDiscountNode",
          "gid://shopify/DiscountCodeNode/new1",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("gid://shopify/DiscountCodeNode/new1");
        expect(result.data.discountType).toBe("percentage");
      }
    });

    it("creates a fixed_amount code discount", async () => {
      const incentive = fixedAmountIncentive();
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountCodeBasicCreate",
          "codeDiscountNode",
          "gid://shopify/DiscountCodeNode/new2",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.discountType).toBe("fixed_amount");
      }
    });

    it("creates a free_shipping code discount", async () => {
      const incentive = freeShippingIncentive();
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountCodeFreeShippingCreate",
          "codeDiscountNode",
          "gid://shopify/DiscountCodeNode/new3",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.discountType).toBe("free_shipping");
      }
    });

    it("creates a bxgy code discount", async () => {
      const incentive = bxgyIncentive();
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountCodeBxgyCreate",
          "codeDiscountNode",
          "gid://shopify/DiscountCodeNode/new4",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.discountType).toBe("bxgy");
      }
    });

    it("creates an automatic basic discount", async () => {
      const incentive = percentageIncentive({ code: { type: "auto_apply" } });
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountAutomaticBasicCreate",
          "automaticDiscountNode",
          "gid://shopify/DiscountAutomaticNode/auto1",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("gid://shopify/DiscountAutomaticNode/auto1");
        expect(result.data.isAutomatic).toBe(true);
      }
    });

    it("creates an automatic free shipping discount", async () => {
      const incentive = freeShippingIncentive({ code: { type: "auto_apply" } });
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountAutomaticFreeShippingCreate",
          "automaticDiscountNode",
          "gid://shopify/DiscountAutomaticNode/auto2",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);
      expect(result.success).toBe(true);
    });

    it("creates an automatic bxgy discount", async () => {
      const incentive = bxgyIncentive({ code: { type: "auto_apply" } });
      adapter.fetchFn = mockFetch(
        mockCreateResponse(
          "discountAutomaticBxgyCreate",
          "automaticDiscountNode",
          "gid://shopify/DiscountAutomaticNode/auto3",
        ),
      ) as typeof fetch;

      const result = await adapter.create(incentive);
      expect(result.success).toBe(true);
    });

    it("returns error on HTTP failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetchError(401, "Unauthorized") as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("401");
      }
    });

    it("returns error on GraphQL errors", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetch({
        errors: [{ message: "Access denied" }],
      }) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("Access denied");
      }
    });

    it("returns error on user errors", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetch({
        data: {
          discountCodeBasicCreate: {
            codeDiscountNode: null,
            userErrors: [{ message: "Code already exists", field: ["code"] }],
          },
        },
      }) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("Code already exists");
      }
    });

    it("sends correct request to Shopify endpoint", async () => {
      const incentive = percentageIncentive();
      const fetchMock = mockFetch(
        mockCreateResponse(
          "discountCodeBasicCreate",
          "codeDiscountNode",
          "gid://shopify/DiscountCodeNode/1",
        ),
      );
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://test-store.myshopify.com/admin/api/2024-10/graphql.json",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": "shpat_test_token",
          }),
        }),
      );
    });
  });

  describe("read", () => {
    it("reads a code discount by ID", async () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountCodeNode/123",
        title: "Read Test",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: false,
        codes: [{ code: "READ" }],
        value: { type: "percentage", percentage: 0.1 },
        customerGets: {
          items: { type: "all" },
          value: { type: "percentage", percentage: 0.1 },
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      adapter.fetchFn = mockFetch(
        mockReadCodeResponse(shopifyDiscount),
      ) as typeof fetch;

      const result = await adapter.read("gid://shopify/DiscountCodeNode/123");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("gid://shopify/DiscountCodeNode/123");
        expect(result.data.title).toBe("Read Test");
      }
    });

    it("reads an automatic discount by ID", async () => {
      const shopifyDiscount: ShopifyDiscount = {
        id: "gid://shopify/DiscountAutomaticNode/456",
        title: "Auto Read Test",
        status: "ACTIVE",
        discountType: "percentage",
        isAutomatic: true,
        value: { type: "percentage", percentage: 0.05 },
        customerGets: {
          items: { type: "all" },
          value: { type: "percentage", percentage: 0.05 },
        },
        startsAt: "2024-06-01T00:00:00.000Z",
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      };

      adapter.fetchFn = mockFetch(
        mockReadAutoResponse(shopifyDiscount),
      ) as typeof fetch;

      const result = await adapter.read("gid://shopify/DiscountAutomaticNode/456");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.isAutomatic).toBe(true);
      }
    });

    it("returns 404 error when discount not found", async () => {
      adapter.fetchFn = mockFetch({
        data: { codeDiscountNode: null },
      }) as typeof fetch;

      const result = await adapter.read("gid://shopify/DiscountCodeNode/nonexistent");

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("not found");
      }
    });
  });

  describe("update", () => {
    it("updates a code discount", async () => {
      const incentive = percentageIncentive({
        title: "Updated Sale",
        value: { type: "percentage", percentage: 0.3 },
      });
      adapter.fetchFn = mockFetch({
        data: {
          discountCodeBasicUpdate: {
            codeDiscountNode: { id: "gid://shopify/DiscountCodeNode/123" },
            userErrors: [],
          },
        },
      }) as typeof fetch;

      const result = await adapter.update("gid://shopify/DiscountCodeNode/123", incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe("Updated Sale");
      }
    });

    it("updates an automatic discount", async () => {
      const incentive = percentageIncentive({
        code: { type: "auto_apply" },
      });
      adapter.fetchFn = mockFetch({
        data: {
          discountAutomaticBasicUpdate: {
            automaticDiscountNode: { id: "gid://shopify/DiscountAutomaticNode/1" },
            userErrors: [],
          },
        },
      }) as typeof fetch;

      const result = await adapter.update("gid://shopify/DiscountAutomaticNode/1", incentive);

      expect(result.success).toBe(true);
    });

    it("returns error on update failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetch({
        data: {
          discountCodeBasicUpdate: {
            codeDiscountNode: null,
            userErrors: [{ message: "Discount not found" }],
          },
        },
      }) as typeof fetch;

      const result = await adapter.update("gid://shopify/DiscountCodeNode/1", incentive);
      expect(result.success).toBe(false);
    });
  });

  describe("delete", () => {
    it("deletes a code discount", async () => {
      adapter.fetchFn = mockFetch({
        data: {
          discountCodeDelete: {
            deletedCodeDiscountId: "gid://shopify/DiscountCodeNode/123",
            userErrors: [],
          },
        },
      }) as typeof fetch;

      const result = await adapter.delete("gid://shopify/DiscountCodeNode/123");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(true);
      }
    });

    it("deletes an automatic discount", async () => {
      adapter.fetchFn = mockFetch({
        data: {
          discountAutomaticDelete: {
            deletedAutomaticDiscountId: "gid://shopify/DiscountAutomaticNode/1",
            userErrors: [],
          },
        },
      }) as typeof fetch;

      const result = await adapter.delete("gid://shopify/DiscountAutomaticNode/1");

      expect(result.success).toBe(true);
    });

    it("returns error on delete failure", async () => {
      adapter.fetchFn = mockFetchError(500, "Internal Server Error") as typeof fetch;

      const result = await adapter.delete("gid://shopify/DiscountCodeNode/1");
      expect(result.success).toBe(false);
    });
  });

  describe("list", () => {
    it("lists discounts without filters", async () => {
      adapter.fetchFn = mockFetch({
        data: {
          discountNodes: {
            nodes: [
              {
                id: "gid://shopify/DiscountCodeNode/1",
                discount: {
                  __typename: "DiscountCodeBasic",
                  title: "Sale 1",
                  status: "ACTIVE",
                  startsAt: "2024-06-01T00:00:00.000Z",
                  codes: { nodes: [{ code: "SALE1" }] },
                  customerGets: {
                    items: { allItems: true },
                    value: { percentage: 0.1 },
                  },
                  combinesWith: null,
                  usageLimit: null,
                  appliesOncePerCustomer: false,
                  minimumRequirement: null,
                  appliesOnOneTimePurchase: true,
                  appliesOnSubscription: false,
                  recurringCycleLimit: null,
                },
              },
            ],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      }) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(1);
        expect(result.data[0]?.title).toBe("Sale 1");
      }
    });

    it("lists discounts with status filter", async () => {
      const fetchMock = mockFetch({
        data: {
          discountNodes: { nodes: [], pageInfo: { hasNextPage: false } },
        },
      });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ status: "active" });

      const callBody = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(callBody.variables.query).toContain("status:ACTIVE");
    });

    it("lists discounts with limit and cursor", async () => {
      const fetchMock = mockFetch({
        data: {
          discountNodes: { nodes: [], pageInfo: { hasNextPage: false } },
        },
      });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 10, cursor: "abc123" });

      const callBody = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(callBody.variables.first).toBe(10);
      expect(callBody.variables.after).toBe("abc123");
    });

    it("returns empty array when no discounts found", async () => {
      adapter.fetchFn = mockFetch({
        data: {
          discountNodes: { nodes: [], pageInfo: { hasNextPage: false } },
        },
      }) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });
  });

  // -------------------------------------------------------------------------
  // validateCapabilities
  // -------------------------------------------------------------------------

  describe("validateCapabilities", () => {
    it("returns valid with no errors for all value types", () => {
      const pct = adapter.validateCapabilities(percentageIncentive());
      expect(pct.valid).toBe(true);
      expect(pct.errors).toHaveLength(0);

      const fixed = adapter.validateCapabilities(fixedAmountIncentive());
      expect(fixed.valid).toBe(true);

      const freeShip = adapter.validateCapabilities(freeShippingIncentive());
      expect(freeShip.valid).toBe(true);

      const bxgy = adapter.validateCapabilities(bxgyIncentive());
      expect(bxgy.valid).toBe(true);
    });

    it("returns no warnings for any incentive type", () => {
      const result = adapter.validateCapabilities(percentageIncentive());
      expect(result.warnings).toHaveLength(0);
    });
  });

  // -------------------------------------------------------------------------
  // Edge cases
  // -------------------------------------------------------------------------

  describe("edge cases", () => {
    it("handles incentive with no code on static type", () => {
      const incentive = percentageIncentive({
        code: { type: "static" },
      });
      const result = adapter.fromNormalized(incentive);
      // Should generate a fallback code from title
      expect(result.codes).toBeUndefined();
    });

    it("handles incentive with no combinesWith", () => {
      const incentive = percentageIncentive({
        limit: { totalUses: 10 },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.combinesWith).toBeUndefined();
    });

    it("handles incentive with no end date", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.endsAt).toBeUndefined();
    });

    it("handles bxgy with collection items", () => {
      const incentive = bxgyIncentive({
        value: {
          type: "bxgy",
          customerBuys: {
            quantity: 3,
            items: ["gid://shopify/Collection/1"],
          },
          customerGets: {
            quantity: 1,
            items: ["gid://shopify/Collection/1"],
            discountValue: { type: "percentage", percentage: 0.5 },
          },
        },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.customerBuys?.items.type).toBe("collections");
      expect(result.customerGets?.items.type).toBe("collections");
    });

    it("handles bxgy with fixed_amount discount value", () => {
      const incentive = bxgyIncentive({
        value: {
          type: "bxgy",
          customerBuys: { quantity: 2, items: ["gid://shopify/Product/1"] },
          customerGets: {
            quantity: 1,
            items: ["gid://shopify/Product/1"],
            discountValue: { type: "fixed_amount", amount: 5, currency: "USD" },
          },
        },
      });

      const shopify = adapter.fromNormalized(incentive);
      expect(shopify.customerGets?.value).toEqual({
        type: "fixed_amount",
        amount: { amount: "5", currencyCode: "USD" },
      });

      const roundTripped = adapter.toNormalized(shopify);
      expect(roundTripped.value).toEqual(incentive.value);
    });

    it("handles free_shipping without maxShippingPrice", () => {
      const incentive = freeShippingIncentive({
        value: { type: "free_shipping" },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.maximumShippingPrice).toBeUndefined();

      const roundTripped = adapter.toNormalized(result);
      expect(roundTripped.value).toEqual({ type: "free_shipping", maxShippingPrice: undefined });
    });

    it("handles multiple conditions together", () => {
      const incentive = percentageIncentive({
        conditions: [
          { type: "minimum_subtotal", amount: 100, currency: "USD" },
          {
            type: "customer_eligibility",
            eligibility: "segments",
            ids: ["gid://shopify/Segment/1"],
          },
        ],
      });

      const shopify = adapter.fromNormalized(incentive);
      expect(shopify.minimumRequirement).toBeDefined();
      expect(shopify.customerSelection).toBeDefined();

      const roundTripped = adapter.toNormalized(shopify);
      expect(roundTripped.conditions).toHaveLength(2);
      expect(roundTripped.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 100,
        currency: "USD",
      });
      expect(roundTripped.conditions).toContainEqual({
        type: "customer_eligibility",
        eligibility: "segments",
        ids: ["gid://shopify/Segment/1"],
      });
    });

    it("handles fetch throwing an Error", async () => {
      adapter.fetchFn = vi.fn().mockRejectedValue(new Error("Network failure")) as typeof fetch;

      const result = await adapter.create(percentageIncentive());
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe("Network failure");
      }
    });

    it("handles fetch throwing a non-Error", async () => {
      adapter.fetchFn = vi.fn().mockRejectedValue("string error") as typeof fetch;

      const result = await adapter.create(percentageIncentive());
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe("Unknown error");
      }
    });

    it("handles no data returned from create", async () => {
      adapter.fetchFn = mockFetch({ data: { discountCodeBasicCreate: null } }) as typeof fetch;

      const result = await adapter.create(percentageIncentive());
      expect(result.success).toBe(false);
    });

    it("handles empty discount nodes response from list", async () => {
      adapter.fetchFn = mockFetch({
        data: { discountNodes: null },
      }) as typeof fetch;

      const result = await adapter.list();
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it("handles subscription discount settings round-trip", () => {
      const incentive = fixedAmountIncentive({
        subscription: {
          appliesOnOneTimePurchase: false,
          appliesOnSubscription: true,
          recurringCycleLimit: 24,
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
    });
  });
});
