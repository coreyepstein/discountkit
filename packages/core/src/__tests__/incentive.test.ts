import { describe, it, expect } from "vitest";
import {
  IncentiveSchema,
  IncentiveStatusSchema,
} from "../schemas/incentive.js";

const validIncentive = {
  id: "dk_test_1",
  title: "Summer Sale",
  status: "active" as const,
  value: { type: "percentage" as const, percentage: 0.25 },
  scope: { type: "all" as const },
  conditions: [],
  limit: {},
  schedule: { startsAt: new Date("2026-01-01") },
  code: { type: "static" as const, code: "SUMMER25" },
  subscription: {
    appliesOnOneTimePurchase: true,
    appliesOnSubscription: false,
  },
};

describe("IncentiveStatusSchema", () => {
  it("accepts active", () => {
    expect(IncentiveStatusSchema.safeParse("active").success).toBe(true);
  });

  it("accepts expired", () => {
    expect(IncentiveStatusSchema.safeParse("expired").success).toBe(true);
  });

  it("accepts scheduled", () => {
    expect(IncentiveStatusSchema.safeParse("scheduled").success).toBe(true);
  });

  it("accepts draft", () => {
    expect(IncentiveStatusSchema.safeParse("draft").success).toBe(true);
  });

  it("rejects invalid status", () => {
    expect(IncentiveStatusSchema.safeParse("archived").success).toBe(false);
  });
});

describe("IncentiveSchema", () => {
  it("accepts valid incentive with all required fields", () => {
    const result = IncentiveSchema.safeParse(validIncentive);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.id).toBe("dk_test_1");
      expect(result.data.title).toBe("Summer Sale");
      expect(result.data.status).toBe("active");
    }
  });

  it("accepts with platformId", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      platformId: "gid://shopify/DiscountCodeNode/12345",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.platformId).toBe(
        "gid://shopify/DiscountCodeNode/12345",
      );
    }
  });

  it("accepts with platform", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      platform: "shopify",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.platform).toBe("shopify");
    }
  });

  it("accepts with extensions", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      extensions: {
        shopify: { discountClass: "ORDER" },
        bigcommerce: { couponId: 42 },
      },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.extensions?.shopify).toEqual({
        discountClass: "ORDER",
      });
    }
  });

  it("accepts without optional fields", () => {
    const result = IncentiveSchema.safeParse(validIncentive);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.platformId).toBeUndefined();
      expect(result.data.platform).toBeUndefined();
      expect(result.data.extensions).toBeUndefined();
    }
  });

  it("accepts percentage value", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      value: { type: "percentage", percentage: 0.5 },
    });
    expect(result.success).toBe(true);
  });

  it("accepts fixed_amount value", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      value: { type: "fixed_amount", amount: 10, currency: "USD" },
    });
    expect(result.success).toBe(true);
  });

  it("accepts free_shipping value", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      value: { type: "free_shipping" },
    });
    expect(result.success).toBe(true);
  });

  it("accepts bxgy value", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      value: {
        type: "bxgy",
        customerBuys: { quantity: 2, items: ["prod_1"] },
        customerGets: {
          quantity: 1,
          discountValue: { type: "percentage", percentage: 1 },
        },
      },
    });
    expect(result.success).toBe(true);
  });

  it("accepts with multiple conditions", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      conditions: [
        { type: "minimum_subtotal", amount: 50, currency: "USD" },
        { type: "minimum_quantity", quantity: 3 },
        { type: "customer_eligibility", eligibility: "segments", ids: ["vip"] },
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.conditions).toHaveLength(3);
    }
  });

  it("accepts with limits and combinesWith", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      limit: {
        totalUses: 100,
        usesPerCustomer: 1,
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: false,
          shippingDiscounts: true,
        },
      },
    });
    expect(result.success).toBe(true);
  });

  it("accepts with schedule including endsAt and timezone", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      schedule: {
        startsAt: "2026-03-01T00:00:00Z",
        endsAt: "2026-04-01T00:00:00Z",
        timezone: "America/New_York",
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing id", () => {
    const { id: _, ...noId } = validIncentive;
    const result = IncentiveSchema.safeParse(noId);
    expect(result.success).toBe(false);
  });

  it("rejects missing title", () => {
    const { title: _, ...noTitle } = validIncentive;
    const result = IncentiveSchema.safeParse(noTitle);
    expect(result.success).toBe(false);
  });

  it("rejects missing status", () => {
    const { status: _, ...noStatus } = validIncentive;
    const result = IncentiveSchema.safeParse(noStatus);
    expect(result.success).toBe(false);
  });

  it("rejects missing value", () => {
    const { value: _, ...noValue } = validIncentive;
    const result = IncentiveSchema.safeParse(noValue);
    expect(result.success).toBe(false);
  });

  it("rejects missing scope", () => {
    const { scope: _, ...noScope } = validIncentive;
    const result = IncentiveSchema.safeParse(noScope);
    expect(result.success).toBe(false);
  });

  it("rejects missing conditions", () => {
    const { conditions: _, ...noConds } = validIncentive;
    const result = IncentiveSchema.safeParse(noConds);
    expect(result.success).toBe(false);
  });

  it("rejects missing limit", () => {
    const { limit: _, ...noLimit } = validIncentive;
    const result = IncentiveSchema.safeParse(noLimit);
    expect(result.success).toBe(false);
  });

  it("rejects missing schedule", () => {
    const { schedule: _, ...noSchedule } = validIncentive;
    const result = IncentiveSchema.safeParse(noSchedule);
    expect(result.success).toBe(false);
  });

  it("rejects missing code", () => {
    const { code: _, ...noCode } = validIncentive;
    const result = IncentiveSchema.safeParse(noCode);
    expect(result.success).toBe(false);
  });

  it("rejects missing subscription", () => {
    const { subscription: _, ...noSub } = validIncentive;
    const result = IncentiveSchema.safeParse(noSub);
    expect(result.success).toBe(false);
  });

  it("rejects invalid status", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      status: "archived",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid value type in incentive", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      value: { type: "bogus" },
    });
    expect(result.success).toBe(false);
  });

  it("validates nested condition within incentive", () => {
    const result = IncentiveSchema.safeParse({
      ...validIncentive,
      conditions: [{ type: "minimum_subtotal", amount: -10, currency: "USD" }],
    });
    expect(result.success).toBe(false);
  });
});
