import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createIncentive,
  assertIncentiveRoundTrip,
} from "@discountkit/core";
import type { Incentive } from "@discountkit/core";
import { BigCommerceAdapter } from "../adapter.js";
import type { BigCommerceCoupon } from "../types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createAdapter(): BigCommerceAdapter {
  const adapter = new BigCommerceAdapter({
    storeHash: "test-store-hash",
    accessToken: "test-access-token",
  });
  return adapter;
}

function mockFetch(responseData: unknown, status = 200): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : status === 204 ? "No Content" : "Error",
    json: async () => responseData,
  });
}

function mockFetchError(status: number, statusText: string): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    statusText,
    json: async () => ({ title: statusText }),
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

function fixedAmountPerItemIncentive(
  overrides: Partial<Incentive> = {},
): Incentive {
  return createIncentive({
    id: "dk_test_per_item",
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

function fixedAmountPerTotalIncentive(
  overrides: Partial<Incentive> = {},
): Incentive {
  return createIncentive({
    id: "dk_test_per_total",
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

function shippingDiscountIncentive(
  overrides: Partial<Incentive> = {},
): Incentive {
  return createIncentive({
    id: "dk_test_shipdiscount",
    title: "Shipping Discount",
    status: "active",
    value: {
      type: "free_shipping",
      maxShippingPrice: { amount: 15, currency: "USD" },
    },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "SHIPDISCOUNT" },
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
// Mock BigCommerce API coupon responses
// ---------------------------------------------------------------------------

function mockBcCoupon(
  overrides: Partial<BigCommerceCoupon> = {},
): BigCommerceCoupon {
  return {
    id: 1,
    name: "Test Coupon",
    type: "percentage_discount",
    amount: "25.0000",
    min_purchase: "0.0000",
    expires: "",
    enabled: true,
    code: "TESTCODE",
    applies_to: { entity: "products", ids: [0] },
    max_uses: 0,
    max_uses_per_customer: 0,
    num_uses: 0,
    date_created: "Sat, 01 Jun 2024 00:00:00 +0000",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("BigCommerceAdapter", () => {
  let adapter: BigCommerceAdapter;

  beforeEach(() => {
    adapter = createAdapter();
  });

  describe("constructor", () => {
    it("sets platform to bigcommerce", () => {
      expect(adapter.platform).toBe("bigcommerce");
    });

    it("uses default API version when not specified", () => {
      const a = new BigCommerceAdapter({
        storeHash: "abc",
        accessToken: "token",
      });
      expect(a.platform).toBe("bigcommerce");
    });
  });

  // -------------------------------------------------------------------------
  // fromNormalized (Universal -> BigCommerce)
  // -------------------------------------------------------------------------

  describe("fromNormalized", () => {
    it("converts percentage incentive to BigCommerceCoupon", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.name).toBe("25% Off Everything");
      expect(result.type).toBe("percentage_discount");
      expect(result.amount).toBe("25");
      expect(result.enabled).toBe(true);
      expect(result.code).toBe("SAVE25");
      expect(result.max_uses).toBe(100);
      expect(result.max_uses_per_customer).toBe(1);
      expect(result.applies_to).toEqual({ entity: "products", ids: [0] });
      expect(result.expires).toBe(END_DATE.toUTCString());
    });

    it("converts per_item_discount incentive to BigCommerceCoupon", () => {
      const incentive = fixedAmountPerItemIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.type).toBe("per_item_discount");
      expect(result.amount).toBe("5");
      expect(result.min_purchase).toBe("50");
      expect(result.applies_to).toEqual({
        entity: "products",
        ids: [101, 102],
      });
    });

    it("converts per_total_discount incentive to BigCommerceCoupon", () => {
      const incentive = fixedAmountPerTotalIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.type).toBe("per_total_discount");
      expect(result.amount).toBe("10");
    });

    it("converts free_shipping incentive to BigCommerceCoupon", () => {
      const incentive = freeShippingIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.type).toBe("free_shipping");
      expect(result.amount).toBe("0");
    });

    it("converts shipping_discount incentive to BigCommerceCoupon", () => {
      const incentive = shippingDiscountIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.type).toBe("shipping_discount");
      expect(result.amount).toBe("15");
    });

    it("converts bxgy incentive to promotion type", () => {
      const incentive = bxgyIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.type).toBe("promotion");
      expect(result.amount).toBe("0");
    });

    it("maps collections scope to categories entity", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"] },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.applies_to).toEqual({
        entity: "categories",
        ids: [10, 20],
      });
    });

    it("maps variants scope to all products fallback", () => {
      const incentive = percentageIncentive({
        scope: { type: "variants", ids: ["v1", "v2"] },
      });
      const result = adapter.fromNormalized(incentive);

      // Variants not supported — falls back to all
      expect(result.applies_to).toEqual({ entity: "products", ids: [0] });
    });

    it("maps draft status to disabled coupon", () => {
      const incentive = percentageIncentive({ status: "draft" });
      const result = adapter.fromNormalized(incentive);
      expect(result.enabled).toBe(false);
    });

    it("maps expired status to disabled coupon", () => {
      const incentive = percentageIncentive({ status: "expired" });
      const result = adapter.fromNormalized(incentive);
      expect(result.enabled).toBe(false);
    });

    it("maps scheduled status to disabled coupon", () => {
      const incentive = percentageIncentive({ status: "scheduled" });
      const result = adapter.fromNormalized(incentive);
      expect(result.enabled).toBe(false);
    });

    it("sets min_purchase to 0 when no subtotal condition", () => {
      const incentive = percentageIncentive({ conditions: [] });
      const result = adapter.fromNormalized(incentive);
      expect(result.min_purchase).toBe("0");
    });

    it("sets empty expires when no end date", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.expires).toBe("");
    });

    it("generates code from title when no code provided", () => {
      const incentive = percentageIncentive({
        code: { type: "static" },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.code).toBe("25%OFFEVERYTHING");
    });

    it("sets max_uses to 0 when no totalUses limit", () => {
      const incentive = percentageIncentive({
        limit: {},
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.max_uses).toBe(0);
    });

    it("preserves BigCommerce extensions from incentive", () => {
      const incentive = percentageIncentive({
        extensions: { bigcommerce: { customField: "value" } },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.rawExtensions?.["customField"]).toBe("value");
    });
  });

  // -------------------------------------------------------------------------
  // toNormalized (BigCommerce -> Universal)
  // -------------------------------------------------------------------------

  describe("toNormalized", () => {
    it("converts percentage_discount coupon to Incentive", () => {
      const coupon = mockBcCoupon({
        id: 42,
        name: "Summer Sale",
        type: "percentage_discount",
        amount: "15.0000",
        enabled: true,
        code: "SUMMER",
        max_uses: 200,
        max_uses_per_customer: 1,
        applies_to: { entity: "products", ids: [0] },
        expires: "Wed, 01 Sep 2027 00:00:00 +0000",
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
      expect(result.platform).toBe("bigcommerce");
      expect(result.platformId).toBe("42");
    });

    it("converts per_item_discount coupon to Incentive", () => {
      const coupon = mockBcCoupon({
        type: "per_item_discount",
        amount: "5.0000",
        applies_to: { entity: "products", ids: [101, 102] },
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

    it("converts per_total_discount coupon to Incentive", () => {
      const coupon = mockBcCoupon({
        type: "per_total_discount",
        amount: "10.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: 10,
        currency: "USD",
        appliesOnEachItem: false,
      });
    });

    it("converts free_shipping coupon to Incentive", () => {
      const coupon = mockBcCoupon({
        type: "free_shipping",
        amount: "0.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({ type: "free_shipping" });
    });

    it("converts shipping_discount coupon to Incentive", () => {
      const coupon = mockBcCoupon({
        type: "shipping_discount",
        amount: "15.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({
        type: "free_shipping",
        maxShippingPrice: { amount: 15, currency: "USD" },
      });
    });

    it("converts promotion coupon to percentage Incentive", () => {
      const coupon = mockBcCoupon({
        type: "promotion",
        amount: "20.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({ type: "percentage", percentage: 0.2 });
    });

    it("converts promotion coupon with zero amount", () => {
      const coupon = mockBcCoupon({
        type: "promotion",
        amount: "0.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({ type: "percentage", percentage: 0 });
    });

    it("converts category scope to collections", () => {
      const coupon = mockBcCoupon({
        applies_to: { entity: "categories", ids: [10, 20, 30] },
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({
        type: "collections",
        ids: ["10", "20", "30"],
      });
    });

    it("converts product scope to products", () => {
      const coupon = mockBcCoupon({
        applies_to: { entity: "products", ids: [100, 200] },
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({
        type: "products",
        ids: ["100", "200"],
      });
    });

    it("handles applies_to.ids=[0] as all scope", () => {
      const coupon = mockBcCoupon({
        applies_to: { entity: "products", ids: [0] },
      });

      const result = adapter.toNormalized(coupon);

      expect(result.scope).toEqual({ type: "all" });
    });

    it("normalizes disabled coupon to draft status", () => {
      const coupon = mockBcCoupon({ enabled: false });

      const result = adapter.toNormalized(coupon);
      expect(result.status).toBe("draft");
    });

    it("normalizes expired coupon to expired status", () => {
      const coupon = mockBcCoupon({
        enabled: true,
        expires: "Fri, 01 Jan 2021 00:00:00 +0000",
      });

      const result = adapter.toNormalized(coupon);
      expect(result.status).toBe("expired");
    });

    it("normalizes min_purchase to minimum_subtotal condition", () => {
      const coupon = mockBcCoupon({
        min_purchase: "50.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 50,
        currency: "USD",
      });
    });

    it("omits subtotal condition when min_purchase is 0", () => {
      const coupon = mockBcCoupon({
        min_purchase: "0.0000",
      });

      const result = adapter.toNormalized(coupon);
      expect(result.conditions).toHaveLength(0);
    });

    it("normalizes subscription to one-time purchase only", () => {
      const coupon = mockBcCoupon();

      const result = adapter.toNormalized(coupon);

      expect(result.subscription).toEqual({
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      });
    });

    it("sets code to static type", () => {
      const coupon = mockBcCoupon({ code: "MYCODE" });

      const result = adapter.toNormalized(coupon);

      expect(result.code).toEqual({ type: "static", code: "MYCODE" });
    });

    it("omits totalUses from limit when max_uses is 0", () => {
      const coupon = mockBcCoupon({ max_uses: 0, max_uses_per_customer: 0 });

      const result = adapter.toNormalized(coupon);

      expect(result.limit).toEqual({});
    });

    it("preserves rawExtensions in extensions.bigcommerce", () => {
      const coupon = mockBcCoupon({
        rawExtensions: { customMeta: "data" },
      });

      const result = adapter.toNormalized(coupon);
      expect(result.extensions).toEqual({ bigcommerce: { customMeta: "data" } });
    });

    it("builds endsAt from expires field", () => {
      const coupon = mockBcCoupon({
        expires: "Tue, 31 Dec 2024 23:59:59 +0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.schedule.endsAt).toBeDefined();
      expect(result.schedule.endsAt?.getFullYear()).toBe(2024);
    });

    it("omits endsAt when expires is empty", () => {
      const coupon = mockBcCoupon({ expires: "" });

      const result = adapter.toNormalized(coupon);

      expect(result.schedule.endsAt).toBeUndefined();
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

    it("round-trips per_item_discount (fixed_amount appliesOnEachItem=true)", () => {
      const incentive = fixedAmountPerItemIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips per_total_discount (fixed_amount appliesOnEachItem=false)", () => {
      const incentive = fixedAmountPerTotalIncentive();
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

    it("round-trips shipping_discount incentive", () => {
      const incentive = shippingDiscountIncentive();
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

    it("round-trips incentive with usage limits", () => {
      const incentive = percentageIncentive({
        limit: { totalUses: 500, usesPerCustomer: 3 },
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
      const responseCoupon = mockBcCoupon({
        id: 42,
        name: "25% Off Everything",
        type: "percentage_discount",
        amount: "25",
        code: "SAVE25",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe(42);
        expect(result.data.type).toBe("percentage_discount");
      }
    });

    it("creates a per_item_discount coupon", async () => {
      const incentive = fixedAmountPerItemIncentive();
      const responseCoupon = mockBcCoupon({
        id: 43,
        type: "per_item_discount",
        amount: "5",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe("per_item_discount");
      }
    });

    it("creates a free_shipping coupon", async () => {
      const incentive = freeShippingIncentive();
      const responseCoupon = mockBcCoupon({
        id: 44,
        type: "free_shipping",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe("free_shipping");
      }
    });

    it("sends correct request to BigCommerce API", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockBcCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.bigcommerce.com/stores/test-store-hash/v2/coupons",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            "X-Auth-Token": "test-access-token",
          }),
        }),
      );
    });

    it("does not send read-only fields in create payload", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockBcCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      const callBody = JSON.parse(
        fetchMock.mock.calls[0]?.[1]?.body as string,
      );
      // These fields should NOT be in the payload
      expect(callBody).not.toHaveProperty("num_uses");
      expect(callBody).not.toHaveProperty("date_created");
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
      const responseCoupon = mockBcCoupon({
        id: 42,
        name: "Read Test",
        code: "READ",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.read("42");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe(42);
        expect(result.data.name).toBe("Read Test");
      }
    });

    it("sends GET request to correct URL", async () => {
      const responseCoupon = mockBcCoupon({ id: 42 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.read("42");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.bigcommerce.com/stores/test-store-hash/v2/coupons/42",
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
      const responseCoupon = mockBcCoupon({
        id: 42,
        name: "Updated Sale",
        amount: "30",
      });

      adapter.fetchFn = mockFetch(responseCoupon) as typeof fetch;

      const result = await adapter.update("42", incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Updated Sale");
      }
    });

    it("sends PUT request with correct ID in URL", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockBcCoupon({ id: 42 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.update("42", incentive);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.bigcommerce.com/stores/test-store-hash/v2/coupons/42",
        expect.objectContaining({ method: "PUT" }),
      );
    });

    it("includes id in the payload body", async () => {
      const incentive = percentageIncentive();
      const responseCoupon = mockBcCoupon({ id: 42 });
      const fetchMock = mockFetch(responseCoupon);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.update("42", incentive);

      const callBody = JSON.parse(
        fetchMock.mock.calls[0]?.[1]?.body as string,
      );
      expect(callBody.id).toBe(42);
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
      adapter.fetchFn = mockFetch(undefined, 204) as typeof fetch;

      const result = await adapter.delete("42");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(true);
      }
    });

    it("sends DELETE request to correct URL", async () => {
      const fetchMock = mockFetch(undefined, 204);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.delete("42");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.bigcommerce.com/stores/test-store-hash/v2/coupons/42",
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
        mockBcCoupon({ id: 1, name: "Coupon 1" }),
        mockBcCoupon({ id: 2, name: "Coupon 2" }),
      ];
      adapter.fetchFn = mockFetch(coupons) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        expect(result.data[0]?.name).toBe("Coupon 1");
      }
    });

    it("lists coupons with limit parameter", async () => {
      const fetchMock = mockFetch([]);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 10 });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("limit=10"),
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

    it("filters by active status client-side", async () => {
      const coupons = [
        mockBcCoupon({ id: 1, enabled: true }),
        mockBcCoupon({ id: 2, enabled: false }),
        mockBcCoupon({ id: 3, enabled: true }),
      ];
      adapter.fetchFn = mockFetch(coupons) as typeof fetch;

      const result = await adapter.list({ status: "active" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        expect(result.data.every((c) => c.enabled)).toBe(true);
      }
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
      const result = adapter.validateCapabilities(
        fixedAmountPerItemIncentive(),
      );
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

    it("errors on BXGY discount type", () => {
      const result = adapter.validateCapabilities(bxgyIncentive());

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({
          feature: "value.bxgy",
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

    it("returns both warnings and errors for BXGY with auto-apply", () => {
      const incentive = bxgyIncentive({
        code: { type: "auto_apply" },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.warnings).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------------------
  // Edge cases
  // -------------------------------------------------------------------------

  describe("edge cases", () => {
    it("handles numeric ID conversion to string for platformId", () => {
      const coupon = mockBcCoupon({ id: 12345 });
      const result = adapter.toNormalized(coupon);
      expect(result.platformId).toBe("12345");
    });

    it("handles string ID conversion to numeric for BigCommerce", () => {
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

    it("handles coupon with empty applies_to ids", () => {
      const coupon = mockBcCoupon({
        applies_to: { entity: "products", ids: [] },
      });
      const result = adapter.toNormalized(coupon);
      // Empty ids array doesn't match the [0] pattern, so it returns products with empty array
      expect(result.scope.type).toBe("products");
    });

    it("handles shipping_discount with zero amount", () => {
      const coupon = mockBcCoupon({
        type: "shipping_discount",
        amount: "0.0000",
      });

      const result = adapter.toNormalized(coupon);

      expect(result.value).toEqual({
        type: "free_shipping",
        maxShippingPrice: undefined,
      });
    });

    it("handles custom API version", () => {
      const a = new BigCommerceAdapter({
        storeHash: "abc",
        accessToken: "token",
        apiVersion: "v3",
      });
      const responseCoupon = mockBcCoupon({ id: 1 });
      const fetchMock = mockFetch(responseCoupon);
      a.fetchFn = fetchMock as typeof fetch;

      void a.read("1");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.bigcommerce.com/stores/abc/v3/coupons/1",
        expect.anything(),
      );
    });

    it("handles RFC 2822 date format in expires", () => {
      const incentive = percentageIncentive({
        schedule: {
          startsAt: FIXED_DATE,
          endsAt: new Date("2024-12-31T23:59:59.000Z"),
        },
      });
      const coupon = adapter.fromNormalized(incentive);

      // The expires should be a valid date string parseable by Date()
      expect(coupon.expires).toBeTruthy();
      expect(new Date(coupon.expires).getFullYear()).toBe(2024);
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

    it("handles fetch throwing a PlatformError", async () => {
      adapter.fetchFn = mockFetchError(429, "Too Many Requests") as typeof fetch;

      const result = await adapter.create(percentageIncentive());
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("429");
      }
    });

    it("list handles both limit and cursor together", async () => {
      const fetchMock = mockFetch([]);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 5, cursor: "3" });

      const url = fetchMock.mock.calls[0]?.[0] as string;
      expect(url).toContain("limit=5");
      expect(url).toContain("page=3");
    });
  });
});
