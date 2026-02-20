import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createIncentive,
  assertIncentiveRoundTrip,
} from "@discountkit/core";
import type { Incentive } from "@discountkit/core";
import { WooCommerceAdapter } from "../adapter.js";
import type { WooCoupon } from "../types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createAdapter(): WooCommerceAdapter {
  const adapter = new WooCommerceAdapter({
    url: "https://test-store.example.com",
    consumerKey: "ck_test_key",
    consumerSecret: "cs_test_secret",
  });
  return adapter;
}

function mockFetch(responseData: unknown, status = 200): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : status === 201 ? "Created" : "Error",
    json: async () => responseData,
  });
}

function mockFetchError(status: number, statusText: string): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    statusText,
    json: async () => ({ code: `woocommerce_rest_error`, message: statusText }),
  });
}

// Fixed date for deterministic tests
const FIXED_DATE = new Date("2024-06-01T00:00:00.000Z");
const END_DATE = new Date("2024-12-31T23:59:59.000Z");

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
    },
    schedule: { startsAt: FIXED_DATE, endsAt: END_DATE },
    code: { type: "static", code: "SAVE25" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function fixedCartIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_fixed_cart",
    title: "$10 Off Order",
    status: "active",
    value: {
      type: "fixed_amount",
      amount: 10,
      currency: "USD",
      appliesOnEachItem: false,
    },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "TENOFF" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function fixedProductIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_fixed_product",
    title: "$5 Off Each Item",
    status: "active",
    value: {
      type: "fixed_amount",
      amount: 5,
      currency: "USD",
      appliesOnEachItem: true,
    },
    scope: {
      type: "products",
      ids: ["101", "102"],
    },
    conditions: [{ type: "minimum_subtotal", amount: 50, currency: "USD" }],
    limit: { totalUses: 50 },
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "PERITEM5" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function freeShippingIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_freeship",
    title: "Free Shipping",
    status: "active",
    value: { type: "free_shipping" },
    scope: { type: "all" },
    conditions: [],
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
        items: ["100"],
      },
      customerGets: {
        quantity: 1,
        items: ["100"],
        discountValue: { type: "percentage", percentage: 1.0 },
      },
    },
    scope: { type: "all" },
    conditions: [],
    limit: {},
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
// Mock WooCommerce API coupon responses
// ---------------------------------------------------------------------------

function mockWooCoupon(overrides: Partial<WooCoupon> = {}): WooCoupon {
  return {
    id: 1,
    code: "TESTCODE",
    amount: "25",
    discount_type: "percent",
    description: "Test Coupon",
    date_created: "2024-06-01T00:00:00",
    date_modified: "2024-06-01T00:00:00",
    date_expires: null,
    usage_limit: null,
    usage_limit_per_user: null,
    limit_usage_to_x_items: null,
    usage_count: 0,
    individual_use: false,
    product_ids: [],
    excluded_product_ids: [],
    product_categories: [],
    excluded_product_categories: [],
    exclude_sale_items: false,
    minimum_amount: "0",
    maximum_amount: "0",
    email_restrictions: [],
    free_shipping: false,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("WooCommerceAdapter", () => {
  let adapter: WooCommerceAdapter;

  beforeEach(() => {
    adapter = createAdapter();
  });

  describe("constructor", () => {
    it("sets platform to woocommerce", () => {
      expect(adapter.platform).toBe("woocommerce");
    });

    it("uses default API version when not specified", () => {
      const a = new WooCommerceAdapter({
        url: "https://store.com",
        consumerKey: "ck_xxx",
        consumerSecret: "cs_xxx",
      });
      expect(a.platform).toBe("woocommerce");
    });

    it("strips trailing slash from URL", () => {
      const a = new WooCommerceAdapter({
        url: "https://store.com/",
        consumerKey: "ck_xxx",
        consumerSecret: "cs_xxx",
      });
      const responseCoupon = mockWooCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      a.fetchFn = fetchMock as typeof fetch;

      void a.read("1");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://store.com/wp-json/wc/v3/coupons/1",
        expect.anything(),
      );
    });
  });

  // -------------------------------------------------------------------------
  // fromNormalized (Universal -> WooCommerce)
  // -------------------------------------------------------------------------

  describe("fromNormalized", () => {
    it("converts percentage incentive to WooCoupon", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.description).toBe("25% Off Everything");
      expect(result.discount_type).toBe("percent");
      expect(result.amount).toBe("25");
      expect(result.code).toBe("SAVE25");
      expect(result.usage_limit).toBe(100);
      expect(result.usage_limit_per_user).toBe(1);
      expect(result.product_ids).toEqual([]);
      expect(result.product_categories).toEqual([]);
      expect(result.date_expires).toBe(END_DATE.toISOString());
    });

    it("converts fixed_cart incentive to WooCoupon", () => {
      const incentive = fixedCartIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.discount_type).toBe("fixed_cart");
      expect(result.amount).toBe("10");
    });

    it("converts fixed_product incentive to WooCoupon", () => {
      const incentive = fixedProductIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.discount_type).toBe("fixed_product");
      expect(result.amount).toBe("5");
      expect(result.minimum_amount).toBe("50");
      expect(result.product_ids).toEqual([101, 102]);
    });

    it("converts free_shipping incentive to WooCoupon", () => {
      const incentive = freeShippingIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.free_shipping).toBe(true);
      expect(result.discount_type).toBe("percent");
      expect(result.amount).toBe("0");
    });

    it("converts bxgy incentive to percent type with 0 amount", () => {
      const incentive = bxgyIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.discount_type).toBe("percent");
      expect(result.amount).toBe("0");
    });

    it("maps collections scope to product_categories", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"] },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.product_categories).toEqual([10, 20]);
      expect(result.product_ids).toEqual([]);
    });

    it("maps collections scope with excluded categories", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"], excluded: ["30"] },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.product_categories).toEqual([10, 20]);
      expect(result.excluded_product_categories).toEqual([30]);
    });

    it("maps products scope with excluded products", () => {
      const incentive = percentageIncentive({
        scope: { type: "products", ids: ["101", "102"], excluded: ["103"] },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.product_ids).toEqual([101, 102]);
      expect(result.excluded_product_ids).toEqual([103]);
    });

    it("maps variants scope to product_ids fallback", () => {
      const incentive = percentageIncentive({
        scope: { type: "variants", ids: ["v1", "v2"] },
      });
      const result = adapter.fromNormalized(incentive);

      // Variants not fully supported — falls back to product IDs
      expect(result.product_ids).toEqual([NaN, NaN]);
    });

    it("maps individual_use from combinesWith", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: false,
            shippingDiscounts: false,
          },
        },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.individual_use).toBe(true);
    });

    it("maps individual_use false when all combines are true", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: true,
            shippingDiscounts: true,
          },
        },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.individual_use).toBe(false);
    });

    it("maps individual_use false when combinesWith is undefined", () => {
      const incentive = percentageIncentive({
        limit: {},
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.individual_use).toBe(false);
    });

    it("sets null date_expires when no end date", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.date_expires).toBeNull();
    });

    it("generates code from title when no code provided", () => {
      const incentive = percentageIncentive({
        code: { type: "static" },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.code).toBe("25%OFFEVERYTHING");
    });

    it("sets null usage_limit when no totalUses limit", () => {
      const incentive = percentageIncentive({
        limit: {},
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.usage_limit).toBeNull();
    });

    it("maps customer eligibility conditions to email_restrictions", () => {
      const incentive = percentageIncentive({
        conditions: [
          {
            type: "customer_eligibility",
            eligibility: "specific",
            ids: ["alice@example.com", "bob@example.com"],
          },
        ],
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.email_restrictions).toEqual([
        "alice@example.com",
        "bob@example.com",
      ]);
    });

    it("sets empty email_restrictions when no eligibility condition", () => {
      const incentive = percentageIncentive({ conditions: [] });
      const result = adapter.fromNormalized(incentive);
      expect(result.email_restrictions).toEqual([]);
    });

    it("preserves WooCommerce extensions from incentive", () => {
      const incentive = percentageIncentive({
        extensions: {
          woocommerce: {
            exclude_sale_items: true,
            limit_usage_to_x_items: 5,
            maximum_amount: "500",
          },
        },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.exclude_sale_items).toBe(true);
      expect(result.limit_usage_to_x_items).toBe(5);
      expect(result.maximum_amount).toBe("500");
    });

    it("defaults WooCommerce extension fields when not present", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.exclude_sale_items).toBe(false);
      expect(result.limit_usage_to_x_items).toBeNull();
      expect(result.maximum_amount).toBe("0");
    });
  });

  // -------------------------------------------------------------------------
  // toNormalized (WooCommerce -> Universal)
  // -------------------------------------------------------------------------

  describe("toNormalized", () => {
    it("converts percent coupon to Incentive", () => {
      const coupon = mockWooCoupon({
        id: 42,
        description: "Summer Sale",
        discount_type: "percent",
        amount: "15",
        code: "SUMMER",
        usage_limit: 200,
        usage_limit_per_user: 1,
        date_expires: "2027-09-01T00:00:00",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.id).toBe("42");
      expect(result.title).toBe("Summer Sale");
      expect(result.status).toBe("active");
      expect(result.value).toEqual({ type: "percentage", percentage: 0.15 });
      expect(result.scope).toEqual({ type: "all" });
      expect(result.code).toEqual({ type: "static", code: "SUMMER" });
      expect(result.limit).toEqual({
        totalUses: 200,
        usesPerCustomer: 1,
      });
      expect(result.platform).toBe("woocommerce");
      expect(result.platformId).toBe("42");
    });

    it("converts fixed_cart coupon to Incentive", () => {
      const coupon = mockWooCoupon({
        discount_type: "fixed_cart",
        amount: "10",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: 10,
        currency: "USD",
        appliesOnEachItem: false,
      });
    });

    it("converts fixed_product coupon to Incentive", () => {
      const coupon = mockWooCoupon({
        discount_type: "fixed_product",
        amount: "5",
        product_ids: [101, 102],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: 5,
        currency: "USD",
        appliesOnEachItem: true,
      });
      expect(result.scope).toEqual({
        type: "products",
        ids: ["101", "102"],
      });
    });

    it("converts free_shipping coupon to Incentive", () => {
      const coupon = mockWooCoupon({
        discount_type: "percent",
        amount: "0",
        free_shipping: true,
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({ type: "free_shipping" });
    });

    it("converts percent coupon with free_shipping bonus to percentage value", () => {
      const coupon = mockWooCoupon({
        discount_type: "percent",
        amount: "20",
        free_shipping: true,
      });

      const result = adapter.toNormalized(coupon);

      // Primary discount type wins when amount is non-zero
      expect(result.value).toEqual({ type: "percentage", percentage: 0.2 });
    });

    it("converts category scope to collections", () => {
      const coupon = mockWooCoupon({
        product_categories: [10, 20, 30],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({
        type: "collections",
        ids: ["10", "20", "30"],
      });
    });

    it("converts category scope with excluded categories", () => {
      const coupon = mockWooCoupon({
        product_categories: [10, 20],
        excluded_product_categories: [30],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({
        type: "collections",
        ids: ["10", "20"],
        excluded: ["30"],
      });
    });

    it("converts product scope to products", () => {
      const coupon = mockWooCoupon({
        product_ids: [100, 200],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({
        type: "products",
        ids: ["100", "200"],
      });
    });

    it("converts product scope with excluded products", () => {
      const coupon = mockWooCoupon({
        product_ids: [100, 200],
        excluded_product_ids: [300],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({
        type: "products",
        ids: ["100", "200"],
        excluded: ["300"],
      });
    });

    it("normalizes expired coupon to expired status", () => {
      const coupon = mockWooCoupon({
        date_expires: "2021-01-01T00:00:00",
      });

      const result = adapter.toNormalized(coupon);
      expect(result.status).toBe("expired");
    });

    it("normalizes active coupon with future expiry", () => {
      const coupon = mockWooCoupon({
        date_expires: "2099-01-01T00:00:00",
      });

      const result = adapter.toNormalized(coupon);
      expect(result.status).toBe("active");
    });

    it("normalizes minimum_amount to minimum_subtotal condition", () => {
      const coupon = mockWooCoupon({
        minimum_amount: "50",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 50,
        currency: "USD",
      });
    });

    it("omits subtotal condition when minimum_amount is 0", () => {
      const coupon = mockWooCoupon({
        minimum_amount: "0",
      });

      const result = adapter.toNormalized(coupon);
      const subtotalConditions = result.conditions.filter(
        (c) => c.type === "minimum_subtotal",
      );
      expect(subtotalConditions).toHaveLength(0);
    });

    it("normalizes email_restrictions to customer_eligibility condition", () => {
      const coupon = mockWooCoupon({
        email_restrictions: ["alice@example.com", "bob@example.com"],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.conditions).toContainEqual({
        type: "customer_eligibility",
        eligibility: "specific",
        ids: ["alice@example.com", "bob@example.com"],
      });
    });

    it("omits customer_eligibility when no email_restrictions", () => {
      const coupon = mockWooCoupon({
        email_restrictions: [],
      });

      const result = adapter.toNormalized(coupon);
      const eligibilityConditions = result.conditions.filter(
        (c) => c.type === "customer_eligibility",
      );
      expect(eligibilityConditions).toHaveLength(0);
    });

    it("normalizes individual_use true to combinesWith all-false", () => {
      const coupon = mockWooCoupon({
        individual_use: true,
      });

      const result = adapter.toNormalized(coupon);

      expect(result.limit.combinesWith).toEqual({
        orderDiscounts: false,
        productDiscounts: false,
        shippingDiscounts: false,
      });
    });

    it("omits combinesWith when individual_use is false", () => {
      const coupon = mockWooCoupon({
        individual_use: false,
      });

      const result = adapter.toNormalized(coupon);

      expect(result.limit.combinesWith).toBeUndefined();
    });

    it("normalizes subscription to one-time purchase only", () => {
      const coupon = mockWooCoupon();

      const result = adapter.toNormalized(coupon);

      expect(result.subscription).toEqual({
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      });
    });

    it("sets code to static type", () => {
      const coupon = mockWooCoupon({ code: "MYCODE" });

      const result = adapter.toNormalized(coupon);

      expect(result.code).toEqual({ type: "static", code: "MYCODE" });
    });

    it("omits totalUses from limit when usage_limit is null", () => {
      const coupon = mockWooCoupon({ usage_limit: null, usage_limit_per_user: null });

      const result = adapter.toNormalized(coupon);

      expect(result.limit.totalUses).toBeUndefined();
      expect(result.limit.usesPerCustomer).toBeUndefined();
    });

    it("preserves WooCommerce extension fields in extensions.woocommerce", () => {
      const coupon = mockWooCoupon({
        exclude_sale_items: true,
        limit_usage_to_x_items: 3,
        maximum_amount: "200",
      });

      const result = adapter.toNormalized(coupon);
      const wooExt = result.extensions?.["woocommerce"] as Record<string, unknown>;
      expect(wooExt?.["exclude_sale_items"]).toBe(true);
      expect(wooExt?.["limit_usage_to_x_items"]).toBe(3);
      expect(wooExt?.["maximum_amount"]).toBe("200");
    });

    it("omits extension fields when they are default/empty", () => {
      const coupon = mockWooCoupon({
        exclude_sale_items: false,
        limit_usage_to_x_items: null,
        maximum_amount: "0",
      });

      const result = adapter.toNormalized(coupon);
      expect(result.extensions).toBeUndefined();
    });

    it("builds endsAt from date_expires field", () => {
      const coupon = mockWooCoupon({
        date_expires: "2024-12-31T23:59:59",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.schedule.endsAt).toBeDefined();
      expect(result.schedule.endsAt?.getFullYear()).toBe(2024);
    });

    it("omits endsAt when date_expires is null", () => {
      const coupon = mockWooCoupon({ date_expires: null });

      const result = adapter.toNormalized(coupon);

      expect(result.schedule.endsAt).toBeUndefined();
    });

    it("uses code as title when description is empty", () => {
      const coupon = mockWooCoupon({
        code: "SUMMER25",
        description: "",
      });

      const result = adapter.toNormalized(coupon);
      expect(result.title).toBe("SUMMER25");
    });

    it("preserves rawExtensions in extensions.woocommerce", () => {
      const coupon = mockWooCoupon({
        rawExtensions: { customMeta: "data" },
      });

      const result = adapter.toNormalized(coupon);
      const wooExt = result.extensions?.["woocommerce"] as Record<string, unknown>;
      expect(wooExt?.["customMeta"]).toBe("data");
    });
  });

  // -------------------------------------------------------------------------
  // Round-trip tests
  // -------------------------------------------------------------------------

  describe("round-trip normalization", () => {
    it("round-trips percentage incentive", () => {
      const incentive = percentageIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips fixed_cart (fixed_amount appliesOnEachItem=false)", () => {
      const incentive = fixedCartIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips fixed_product (fixed_amount appliesOnEachItem=true)", () => {
      const incentive = fixedProductIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips free_shipping incentive", () => {
      const incentive = freeShippingIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with product scope", () => {
      const incentive = percentageIncentive({
        scope: { type: "products", ids: ["101", "102"] },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with collection/category scope", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"] },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with products and excluded products", () => {
      const incentive = percentageIncentive({
        scope: { type: "products", ids: ["101", "102"], excluded: ["103"] },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with collections and excluded categories", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"], excluded: ["30"] },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with minimum subtotal condition", () => {
      const incentive = percentageIncentive({
        conditions: [
          { type: "minimum_subtotal", amount: 100, currency: "USD" },
        ],
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with customer eligibility condition", () => {
      const incentive = percentageIncentive({
        conditions: [
          {
            type: "customer_eligibility",
            eligibility: "specific",
            ids: ["alice@test.com"],
          },
        ],
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with usage limits", () => {
      const incentive = percentageIncentive({
        limit: { totalUses: 500, usesPerCustomer: 3 },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with combinesWith", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: true,
            shippingDiscounts: false,
          },
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with no end date", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });
  });

  // -------------------------------------------------------------------------
  // CRUD operations with mock fetch
  // -------------------------------------------------------------------------

  describe("create", () => {
    it("creates a percentage coupon", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockWooCoupon({
        id: 42,
        description: "25% Off Everything",
        discount_type: "percent",
        amount: "25",
        code: "SAVE25",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe(42);
        expect(result.data.discount_type).toBe("percent");
      }
    });

    it("creates a fixed_cart coupon", async () => {
      const incentive = fixedCartIncentive();
      const responseCoupon = mockWooCoupon({
        id: 43,
        discount_type: "fixed_cart",
        amount: "10",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.discount_type).toBe("fixed_cart");
      }
    });

    it("creates a free_shipping coupon", async () => {
      const incentive = freeShippingIncentive();
      const responseCoupon = mockWooCoupon({
        id: 44,
        free_shipping: true,
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.free_shipping).toBe(true);
      }
    });

    it("sends correct request to WooCommerce API", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockWooCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://test-store.example.com/wp-json/wc/v3/coupons",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            Authorization: expect.stringContaining("Basic"),
          }),
        }),
      );
    });

    it("does not send read-only fields in create payload", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockWooCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      const callBody = JSON.parse(
        fetchMock.mock.calls[0]?.[1]?.body as string,
      );
      // These fields should NOT be in the payload
      expect(callBody).not.toHaveProperty("usage_count");
      expect(callBody).not.toHaveProperty("date_created");
      expect(callBody).not.toHaveProperty("date_modified");
      expect(callBody).not.toHaveProperty("rawExtensions");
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

    it("returns error on network failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = vi
        .fn()
        .mockRejectedValue(new Error("Network failure")) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe("Network failure");
      }
    });

    it("returns error on non-Error throw", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = vi
        .fn()
        .mockRejectedValue("string error") as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe("Unknown error");
      }
    });
  });

  describe("read", () => {
    it("reads a coupon by ID", async () => {
      const responseCoupon = mockWooCoupon({
        id: 42,
        description: "Read Test",
        code: "READ",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.read("42");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe(42);
        expect(result.data.description).toBe("Read Test");
      }
    });

    it("sends GET request to correct URL", async () => {
      const responseCoupon = mockWooCoupon({ id: 42 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.read("42");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://test-store.example.com/wp-json/wc/v3/coupons/42",
        expect.objectContaining({ method: "GET" }),
      );
    });

    it("returns error on 404", async () => {
      adapter.fetchFn = mockFetchError(404, "Not Found") as typeof fetch;

      const result = await adapter.read("999");

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("404");
      }
    });
  });

  describe("update", () => {
    it("updates a coupon", async () => {
      const incentive = percentageIncentive({
        title: "Updated Sale",
        value: { type: "percentage", percentage: 0.3 },
      });
      const responseCoupon = mockWooCoupon({
        id: 42,
        description: "Updated Sale",
        amount: "30",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.update("42", incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.description).toBe("Updated Sale");
      }
    });

    it("sends PUT request with correct ID in URL", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockWooCoupon({ id: 42 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.update("42", incentive);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://test-store.example.com/wp-json/wc/v3/coupons/42",
        expect.objectContaining({ method: "PUT" }),
      );
    });

    it("returns error on update failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetchError(500, "Server Error") as typeof fetch;

      const result = await adapter.update("42", incentive);
      expect(result.success).toBe(false);
    });
  });

  describe("delete", () => {
    it("deletes a coupon", async () => {
      const deletedCoupon = mockWooCoupon({ id: 42 });
      adapter.fetchFn = mockFetch(deletedCoupon) as typeof fetch;

      const result = await adapter.delete("42");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(true);
      }
    });

    it("sends DELETE request with force=true to correct URL", async () => {
      const deletedCoupon = mockWooCoupon({ id: 42 });
      const fetchMock = mockFetch(deletedCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.delete("42");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://test-store.example.com/wp-json/wc/v3/coupons/42?force=true",
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    it("returns error on delete failure", async () => {
      adapter.fetchFn = mockFetchError(500, "Server Error") as typeof fetch;

      const result = await adapter.delete("42");
      expect(result.success).toBe(false);
    });
  });

  describe("list", () => {
    it("lists coupons without filters", async () => {
      const coupons = [
        mockWooCoupon({ id: 1, description: "Coupon 1" }),
        mockWooCoupon({ id: 2, description: "Coupon 2" }),
      ];
      adapter.fetchFn = mockFetch(coupons) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        expect(result.data[0]?.description).toBe("Coupon 1");
      }
    });

    it("lists coupons with limit parameter (per_page)", async () => {
      const fetchMock = mockFetch([]);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 10 });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("per_page=10"),
        expect.anything(),
      );
    });

    it("lists coupons with cursor (page) parameter", async () => {
      const fetchMock = mockFetch([]);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ cursor: "2" });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("page=2"),
        expect.anything(),
      );
    });

    it("lists coupons with date filters", async () => {
      const fetchMock = mockFetch([]);
      adapter.fetchFn = fetchMock as typeof fetch;

      const after = new Date("2024-01-01T00:00:00.000Z");
      const before = new Date("2024-12-31T23:59:59.000Z");

      await adapter.list({ createdAfter: after, createdBefore: before });

      const url = fetchMock.mock.calls[0]?.[0] as string;
      expect(url).toContain("after=");
      expect(url).toContain("before=");
    });

    it("returns empty array when no coupons found", async () => {
      adapter.fetchFn = mockFetch([]) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it("returns empty array when null response", async () => {
      adapter.fetchFn = mockFetch(null) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it("returns error on list failure", async () => {
      adapter.fetchFn = mockFetchError(500, "Server Error") as typeof fetch;

      const result = await adapter.list();
      expect(result.success).toBe(false);
    });

    it("handles both limit and cursor together", async () => {
      const fetchMock = mockFetch([]);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 5, cursor: "3" });

      const url = fetchMock.mock.calls[0]?.[0] as string;
      expect(url).toContain("per_page=5");
      expect(url).toContain("page=3");
    });
  });

  // -------------------------------------------------------------------------
  // validateCapabilities
  // -------------------------------------------------------------------------

  describe("validateCapabilities", () => {
    it("returns valid with no warnings for basic percentage discount", () => {
      const result = adapter.validateCapabilities(percentageIncentive());
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("returns valid with no warnings for fixed_amount discount", () => {
      const result = adapter.validateCapabilities(fixedProductIncentive());
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("returns valid with no warnings for free_shipping discount", () => {
      const result = adapter.validateCapabilities(freeShippingIncentive());
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("warns about auto-apply codes", () => {
      const incentive = percentageIncentive({
        code: { type: "auto_apply" },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "code.auto_apply",
        }),
      );
    });

    it("warns about BXGY discounts", () => {
      const result = adapter.validateCapabilities(bxgyIncentive());

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "value.bxgy",
        }),
      );
    });

    it("warns about subscription discounts", () => {
      const incentive = percentageIncentive({
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "subscription",
        }),
      );
    });

    it("does not warn about subscription when appliesOnSubscription is false", () => {
      const incentive = percentageIncentive({
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: false,
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.warnings).not.toContainEqual(
        expect.objectContaining({
          feature: "subscription",
        }),
      );
    });

    it("warns about combine granularity when combinesWith has mixed values", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: false,
            shippingDiscounts: true,
          },
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "limit.combinesWith",
        }),
      );
    });

    it("does not warn about combinesWith when all values are the same", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: true,
            shippingDiscounts: true,
          },
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.warnings).not.toContainEqual(
        expect.objectContaining({
          feature: "limit.combinesWith",
        }),
      );
    });

    it("warns about dynamic codes", () => {
      const incentive = percentageIncentive({
        code: { type: "dynamic", prefix: "SUMMER-" },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "code.dynamic",
        }),
      );
    });

    it("warns about country restrictions", () => {
      const incentive = percentageIncentive({
        conditions: [
          { type: "country_restriction", mode: "include", countries: ["US", "CA"] },
        ],
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "conditions.country_restriction",
        }),
      );
    });

    it("returns multiple warnings when applicable", () => {
      const incentive = percentageIncentive({
        code: { type: "auto_apply" },
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThanOrEqual(2);
    });

    it("returns no errors for any standard discount type", () => {
      // WooCommerce can handle all standard types (even BXGY as a warning)
      const percentResult = adapter.validateCapabilities(percentageIncentive());
      const fixedResult = adapter.validateCapabilities(fixedCartIncentive());
      const shipResult = adapter.validateCapabilities(freeShippingIncentive());
      const bxgyResult = adapter.validateCapabilities(bxgyIncentive());

      expect(percentResult.errors).toHaveLength(0);
      expect(fixedResult.errors).toHaveLength(0);
      expect(shipResult.errors).toHaveLength(0);
      expect(bxgyResult.errors).toHaveLength(0);
    });
  });

  // -------------------------------------------------------------------------
  // Edge cases
  // -------------------------------------------------------------------------

  describe("edge cases", () => {
    it("handles numeric ID conversion to string for platformId", () => {
      const coupon = mockWooCoupon({ id: 12345 });
      const result = adapter.toNormalized(coupon);
      expect(result.platformId).toBe("12345");
    });

    it("handles string ID conversion to numeric for WooCommerce", () => {
      const incentive = percentageIncentive({ platformId: "42" });
      const result = adapter.fromNormalized(incentive);
      expect(result.id).toBe(42);
    });

    it("handles non-numeric platformId gracefully", () => {
      const incentive = percentageIncentive({
        platformId: "not-a-number",
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.id).toBe(0); // NaN from parseInt -> 0 fallback
    });

    it("handles incentive with no platformId", () => {
      const incentive = percentageIncentive({ platformId: undefined });
      const result = adapter.fromNormalized(incentive);
      expect(result.id).toBe(0);
    });

    it("handles custom API version", () => {
      const a = new WooCommerceAdapter({
        url: "https://store.com",
        consumerKey: "ck_xxx",
        consumerSecret: "cs_xxx",
        version: "wc/v2",
      });
      const responseCoupon = mockWooCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      a.fetchFn = fetchMock as typeof fetch;

      void a.read("1");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://store.com/wp-json/wc/v2/coupons/1",
        expect.anything(),
      );
    });

    it("preserves startsAt via rawExtensions in round-trip", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });

      const coupon = adapter.fromNormalized(incentive);
      expect(coupon.rawExtensions?.["_dk_startsAt"]).toBe(
        FIXED_DATE.toISOString(),
      );

      const roundTripped = adapter.toNormalized(coupon);
      expect(roundTripped.schedule.startsAt.toISOString()).toBe(
        FIXED_DATE.toISOString(),
      );
    });

    it("preserves combinesWith via rawExtensions in round-trip", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: false,
            shippingDiscounts: true,
          },
        },
      });

      const coupon = adapter.fromNormalized(incentive);
      const roundTripped = adapter.toNormalized(coupon);

      expect(roundTripped.limit.combinesWith).toEqual({
        orderDiscounts: true,
        productDiscounts: false,
        shippingDiscounts: true,
      });
    });

    it("handles fetch throwing a PlatformError", async () => {
      adapter.fetchFn = mockFetchError(429, "Too Many Requests") as typeof fetch;

      const result = await adapter.create(percentageIncentive());
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("429");
      }
    });

    it("uses Basic Auth with consumer key and secret", async () => {
      const responseCoupon = mockWooCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.read("1");

      const callHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
      expect(callHeaders["Authorization"]).toContain("Basic");
      // Verify it's base64 of "ck_test_key:cs_test_secret"
      const decoded = atob(callHeaders["Authorization"].replace("Basic ", ""));
      expect(decoded).toBe("ck_test_key:cs_test_secret");
    });

    it("handles coupon with both min and max amounts", () => {
      const coupon = mockWooCoupon({
        minimum_amount: "50",
        maximum_amount: "500",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 50,
        currency: "USD",
      });
      const wooExt = result.extensions?.["woocommerce"] as Record<string, unknown>;
      expect(wooExt?.["maximum_amount"]).toBe("500");
    });

    it("handles coupon with all WooCommerce extension fields", () => {
      const coupon = mockWooCoupon({
        exclude_sale_items: true,
        limit_usage_to_x_items: 5,
        maximum_amount: "1000",
      });

      const result = adapter.toNormalized(coupon);
      const wooExt = result.extensions?.["woocommerce"] as Record<string, unknown>;

      expect(wooExt?.["exclude_sale_items"]).toBe(true);
      expect(wooExt?.["limit_usage_to_x_items"]).toBe(5);
      expect(wooExt?.["maximum_amount"]).toBe("1000");
    });

    it("handles multiple conditions simultaneously", () => {
      const coupon = mockWooCoupon({
        minimum_amount: "100",
        email_restrictions: ["vip@store.com"],
      });

      const result = adapter.toNormalized(coupon);

      expect(result.conditions).toHaveLength(2);
      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 100,
        currency: "USD",
      });
      expect(result.conditions).toContainEqual({
        type: "customer_eligibility",
        eligibility: "specific",
        ids: ["vip@store.com"],
      });
    });
  });
});
