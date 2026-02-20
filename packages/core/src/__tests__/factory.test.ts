import { describe, it, expect } from "vitest";
import { createIncentive } from "../factory.js";
import { IncentiveSchema } from "../schemas/incentive.js";

describe("createIncentive", () => {
  it("creates a valid incentive with defaults", () => {
    const incentive = createIncentive();
    const result = IncentiveSchema.safeParse(incentive);
    expect(result.success).toBe(true);
  });

  it("generates a unique id", () => {
    const a = createIncentive();
    const b = createIncentive();
    expect(a.id).not.toBe(b.id);
  });

  it("id starts with dk_ prefix", () => {
    const incentive = createIncentive();
    expect(incentive.id).toMatch(/^dk_/);
  });

  it("defaults to 'Untitled Discount' title", () => {
    const incentive = createIncentive();
    expect(incentive.title).toBe("Untitled Discount");
  });

  it("defaults to draft status", () => {
    const incentive = createIncentive();
    expect(incentive.status).toBe("draft");
  });

  it("defaults to 10% percentage value", () => {
    const incentive = createIncentive();
    expect(incentive.value).toEqual({ type: "percentage", percentage: 0.1 });
  });

  it("defaults to all scope", () => {
    const incentive = createIncentive();
    expect(incentive.scope).toEqual({ type: "all" });
  });

  it("defaults to empty conditions", () => {
    const incentive = createIncentive();
    expect(incentive.conditions).toEqual([]);
  });

  it("defaults to empty limit", () => {
    const incentive = createIncentive();
    expect(incentive.limit).toEqual({});
  });

  it("defaults to current date for schedule.startsAt", () => {
    const before = new Date();
    const incentive = createIncentive();
    const after = new Date();
    expect(incentive.schedule.startsAt.getTime()).toBeGreaterThanOrEqual(
      before.getTime(),
    );
    expect(incentive.schedule.startsAt.getTime()).toBeLessThanOrEqual(
      after.getTime(),
    );
  });

  it("defaults to static empty code", () => {
    const incentive = createIncentive();
    expect(incentive.code).toEqual({ type: "static", code: "" });
  });

  it("defaults to one-time purchase only subscription", () => {
    const incentive = createIncentive();
    expect(incentive.subscription).toEqual({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    });
  });

  it("defaults platformId to undefined", () => {
    const incentive = createIncentive();
    expect(incentive.platformId).toBeUndefined();
  });

  it("defaults platform to undefined", () => {
    const incentive = createIncentive();
    expect(incentive.platform).toBeUndefined();
  });

  it("defaults extensions to undefined", () => {
    const incentive = createIncentive();
    expect(incentive.extensions).toBeUndefined();
  });

  it("overrides title", () => {
    const incentive = createIncentive({ title: "Black Friday" });
    expect(incentive.title).toBe("Black Friday");
  });

  it("overrides status", () => {
    const incentive = createIncentive({ status: "active" });
    expect(incentive.status).toBe("active");
  });

  it("overrides value", () => {
    const incentive = createIncentive({
      value: { type: "fixed_amount", amount: 20, currency: "USD" },
    });
    expect(incentive.value).toEqual({
      type: "fixed_amount",
      amount: 20,
      currency: "USD",
    });
  });

  it("overrides scope", () => {
    const incentive = createIncentive({
      scope: { type: "products", ids: ["p1"] },
    });
    expect(incentive.scope).toEqual({ type: "products", ids: ["p1"] });
  });

  it("overrides conditions", () => {
    const incentive = createIncentive({
      conditions: [{ type: "minimum_quantity", quantity: 5 }],
    });
    expect(incentive.conditions).toHaveLength(1);
  });

  it("overrides limit", () => {
    const incentive = createIncentive({
      limit: { totalUses: 100, usesPerCustomer: 2 },
    });
    expect(incentive.limit.totalUses).toBe(100);
    expect(incentive.limit.usesPerCustomer).toBe(2);
  });

  it("overrides schedule", () => {
    const date = new Date("2026-06-01");
    const incentive = createIncentive({
      schedule: { startsAt: date },
    });
    expect(incentive.schedule.startsAt).toBe(date);
  });

  it("overrides code", () => {
    const incentive = createIncentive({
      code: { type: "auto_apply" },
    });
    expect(incentive.code.type).toBe("auto_apply");
  });

  it("overrides subscription", () => {
    const incentive = createIncentive({
      subscription: {
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: true,
        recurringCycleLimit: 3,
      },
    });
    expect(incentive.subscription.appliesOnSubscription).toBe(true);
    expect(incentive.subscription.recurringCycleLimit).toBe(3);
  });

  it("overrides id", () => {
    const incentive = createIncentive({ id: "custom_id" });
    expect(incentive.id).toBe("custom_id");
  });

  it("sets platformId when provided", () => {
    const incentive = createIncentive({ platformId: "shopify_123" });
    expect(incentive.platformId).toBe("shopify_123");
  });

  it("sets platform when provided", () => {
    const incentive = createIncentive({ platform: "shopify" });
    expect(incentive.platform).toBe("shopify");
  });

  it("sets extensions when provided", () => {
    const incentive = createIncentive({
      extensions: { shopify: { foo: "bar" } },
    });
    expect(incentive.extensions).toEqual({ shopify: { foo: "bar" } });
  });

  it("created incentive validates against schema", () => {
    const incentive = createIncentive({
      title: "Full Override Test",
      status: "active",
      value: { type: "free_shipping" },
      scope: { type: "collections", ids: ["col_1"] },
      conditions: [
        { type: "minimum_subtotal", amount: 100, currency: "EUR" },
      ],
      limit: {
        totalUses: 500,
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: true,
          shippingDiscounts: false,
        },
      },
      schedule: {
        startsAt: new Date("2026-01-01"),
        endsAt: new Date("2026-12-31"),
        timezone: "UTC",
      },
      code: { type: "dynamic", prefix: "HOLIDAY-" },
      subscription: {
        appliesOnOneTimePurchase: false,
        appliesOnSubscription: true,
        recurringCycleLimit: 6,
      },
      platform: "bigcommerce",
      platformId: "bc_999",
      extensions: { bigcommerce: { couponType: "percentage_discount" } },
    });

    const result = IncentiveSchema.safeParse(incentive);
    expect(result.success).toBe(true);
  });
});
