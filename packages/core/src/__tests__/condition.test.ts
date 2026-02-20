import { describe, it, expect } from "vitest";
import {
  ConditionSchema,
  MinimumSubtotalConditionSchema,
  MinimumQuantityConditionSchema,
  CustomerEligibilityConditionSchema,
  CountryRestrictionConditionSchema,
} from "../schemas/condition.js";

describe("MinimumSubtotalConditionSchema", () => {
  it("accepts valid minimum subtotal", () => {
    const result = MinimumSubtotalConditionSchema.safeParse({
      type: "minimum_subtotal",
      amount: 50,
      currency: "USD",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount).toBe(50);
      expect(result.data.currency).toBe("USD");
    }
  });

  it("accepts zero amount", () => {
    const result = MinimumSubtotalConditionSchema.safeParse({
      type: "minimum_subtotal",
      amount: 0,
      currency: "EUR",
    });
    expect(result.success).toBe(true);
  });

  it("rejects negative amount", () => {
    const result = MinimumSubtotalConditionSchema.safeParse({
      type: "minimum_subtotal",
      amount: -10,
      currency: "USD",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing currency", () => {
    const result = MinimumSubtotalConditionSchema.safeParse({
      type: "minimum_subtotal",
      amount: 50,
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid currency length", () => {
    const result = MinimumSubtotalConditionSchema.safeParse({
      type: "minimum_subtotal",
      amount: 50,
      currency: "US",
    });
    expect(result.success).toBe(false);
  });
});

describe("MinimumQuantityConditionSchema", () => {
  it("accepts valid minimum quantity", () => {
    const result = MinimumQuantityConditionSchema.safeParse({
      type: "minimum_quantity",
      quantity: 3,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.quantity).toBe(3);
    }
  });

  it("rejects zero quantity", () => {
    const result = MinimumQuantityConditionSchema.safeParse({
      type: "minimum_quantity",
      quantity: 0,
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative quantity", () => {
    const result = MinimumQuantityConditionSchema.safeParse({
      type: "minimum_quantity",
      quantity: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects fractional quantity", () => {
    const result = MinimumQuantityConditionSchema.safeParse({
      type: "minimum_quantity",
      quantity: 2.5,
    });
    expect(result.success).toBe(false);
  });
});

describe("CustomerEligibilityConditionSchema", () => {
  it("accepts 'all' eligibility", () => {
    const result = CustomerEligibilityConditionSchema.safeParse({
      type: "customer_eligibility",
      eligibility: "all",
    });
    expect(result.success).toBe(true);
  });

  it("accepts 'segments' with ids", () => {
    const result = CustomerEligibilityConditionSchema.safeParse({
      type: "customer_eligibility",
      eligibility: "segments",
      ids: ["seg_vip", "seg_wholesale"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.ids).toEqual(["seg_vip", "seg_wholesale"]);
    }
  });

  it("accepts 'specific' with customer ids", () => {
    const result = CustomerEligibilityConditionSchema.safeParse({
      type: "customer_eligibility",
      eligibility: "specific",
      ids: ["cust_123", "cust_456"],
    });
    expect(result.success).toBe(true);
  });

  it("accepts 'all' without ids (optional)", () => {
    const result = CustomerEligibilityConditionSchema.safeParse({
      type: "customer_eligibility",
      eligibility: "all",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.ids).toBeUndefined();
    }
  });

  it("rejects invalid eligibility value", () => {
    const result = CustomerEligibilityConditionSchema.safeParse({
      type: "customer_eligibility",
      eligibility: "vip_only",
    });
    expect(result.success).toBe(false);
  });
});

describe("CountryRestrictionConditionSchema", () => {
  it("accepts include mode", () => {
    const result = CountryRestrictionConditionSchema.safeParse({
      type: "country_restriction",
      mode: "include",
      countries: ["US", "CA"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.mode).toBe("include");
      expect(result.data.countries).toEqual(["US", "CA"]);
    }
  });

  it("accepts exclude mode", () => {
    const result = CountryRestrictionConditionSchema.safeParse({
      type: "country_restriction",
      mode: "exclude",
      countries: ["RU"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty countries array", () => {
    const result = CountryRestrictionConditionSchema.safeParse({
      type: "country_restriction",
      mode: "include",
      countries: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects country code wrong length", () => {
    const result = CountryRestrictionConditionSchema.safeParse({
      type: "country_restriction",
      mode: "include",
      countries: ["USA"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid mode", () => {
    const result = CountryRestrictionConditionSchema.safeParse({
      type: "country_restriction",
      mode: "allow",
      countries: ["US"],
    });
    expect(result.success).toBe(false);
  });
});

describe("ConditionSchema (discriminated union)", () => {
  it("correctly discriminates minimum_subtotal", () => {
    const result = ConditionSchema.safeParse({
      type: "minimum_subtotal",
      amount: 100,
      currency: "USD",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("minimum_subtotal");
    }
  });

  it("correctly discriminates minimum_quantity", () => {
    const result = ConditionSchema.safeParse({
      type: "minimum_quantity",
      quantity: 5,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("minimum_quantity");
    }
  });

  it("correctly discriminates customer_eligibility", () => {
    const result = ConditionSchema.safeParse({
      type: "customer_eligibility",
      eligibility: "all",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("customer_eligibility");
    }
  });

  it("correctly discriminates country_restriction", () => {
    const result = ConditionSchema.safeParse({
      type: "country_restriction",
      mode: "include",
      countries: ["GB"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("country_restriction");
    }
  });

  it("rejects unknown condition type", () => {
    const result = ConditionSchema.safeParse({
      type: "first_order",
    });
    expect(result.success).toBe(false);
  });
});
