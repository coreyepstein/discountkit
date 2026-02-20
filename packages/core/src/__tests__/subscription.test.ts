import { describe, it, expect } from "vitest";
import { SubscriptionSchema } from "../schemas/subscription.js";

describe("SubscriptionSchema", () => {
  it("accepts one-time only", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.appliesOnOneTimePurchase).toBe(true);
      expect(result.data.appliesOnSubscription).toBe(false);
    }
  });

  it("accepts subscription only", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: false,
      appliesOnSubscription: true,
    });
    expect(result.success).toBe(true);
  });

  it("accepts both purchase types", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
    });
    expect(result.success).toBe(true);
  });

  it("accepts with recurringCycleLimit", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: false,
      appliesOnSubscription: true,
      recurringCycleLimit: 3,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.recurringCycleLimit).toBe(3);
    }
  });

  it("accepts without recurringCycleLimit (unlimited)", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.recurringCycleLimit).toBeUndefined();
    }
  });

  it("rejects missing appliesOnOneTimePurchase", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnSubscription: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing appliesOnSubscription", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects zero recurringCycleLimit", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
      recurringCycleLimit: 0,
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative recurringCycleLimit", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
      recurringCycleLimit: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects fractional recurringCycleLimit", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
      recurringCycleLimit: 2.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-boolean values", () => {
    const result = SubscriptionSchema.safeParse({
      appliesOnOneTimePurchase: "yes",
      appliesOnSubscription: "no",
    });
    expect(result.success).toBe(false);
  });
});
