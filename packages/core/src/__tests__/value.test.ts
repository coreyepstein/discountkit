import { describe, it, expect } from "vitest";
import {
  ValueSchema,
  PercentageValueSchema,
  FixedAmountValueSchema,
  FreeShippingValueSchema,
  BxgyValueSchema,
  BxgyCustomerBuysSchema,
  BxgyCustomerGetsSchema,
} from "../schemas/value.js";

describe("PercentageValueSchema", () => {
  it("accepts valid percentage", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
      percentage: 0.25,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.percentage).toBe(0.25);
    }
  });

  it("accepts 0% (no discount)", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
      percentage: 0,
    });
    expect(result.success).toBe(true);
  });

  it("accepts 100% (free)", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
      percentage: 1,
    });
    expect(result.success).toBe(true);
  });

  it("rejects percentage > 1", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
      percentage: 1.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative percentage", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
      percentage: -0.1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing percentage", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-number percentage", () => {
    const result = PercentageValueSchema.safeParse({
      type: "percentage",
      percentage: "25%",
    });
    expect(result.success).toBe(false);
  });
});

describe("FixedAmountValueSchema", () => {
  it("accepts valid fixed amount", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 10.5,
      currency: "USD",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount).toBe(10.5);
      expect(result.data.currency).toBe("USD");
    }
  });

  it("accepts with appliesOnEachItem", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 5,
      currency: "EUR",
      appliesOnEachItem: true,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.appliesOnEachItem).toBe(true);
    }
  });

  it("accepts without appliesOnEachItem (optional)", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 5,
      currency: "EUR",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.appliesOnEachItem).toBeUndefined();
    }
  });

  it("rejects zero amount", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 0,
      currency: "USD",
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative amount", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: -5,
      currency: "USD",
    });
    expect(result.success).toBe(false);
  });

  it("rejects currency code too short", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 10,
      currency: "US",
    });
    expect(result.success).toBe(false);
  });

  it("rejects currency code too long", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 10,
      currency: "USDX",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing currency", () => {
    const result = FixedAmountValueSchema.safeParse({
      type: "fixed_amount",
      amount: 10,
    });
    expect(result.success).toBe(false);
  });
});

describe("FreeShippingValueSchema", () => {
  it("accepts free shipping without cap", () => {
    const result = FreeShippingValueSchema.safeParse({
      type: "free_shipping",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.maxShippingPrice).toBeUndefined();
    }
  });

  it("accepts free shipping with max price cap", () => {
    const result = FreeShippingValueSchema.safeParse({
      type: "free_shipping",
      maxShippingPrice: { amount: 15.99, currency: "USD" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.maxShippingPrice?.amount).toBe(15.99);
      expect(result.data.maxShippingPrice?.currency).toBe("USD");
    }
  });

  it("accepts zero max shipping price", () => {
    const result = FreeShippingValueSchema.safeParse({
      type: "free_shipping",
      maxShippingPrice: { amount: 0, currency: "USD" },
    });
    expect(result.success).toBe(true);
  });

  it("rejects negative max shipping price", () => {
    const result = FreeShippingValueSchema.safeParse({
      type: "free_shipping",
      maxShippingPrice: { amount: -5, currency: "USD" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects max shipping price with invalid currency", () => {
    const result = FreeShippingValueSchema.safeParse({
      type: "free_shipping",
      maxShippingPrice: { amount: 10, currency: "X" },
    });
    expect(result.success).toBe(false);
  });
});

describe("BxgyCustomerBuysSchema", () => {
  it("accepts valid customer buys", () => {
    const result = BxgyCustomerBuysSchema.safeParse({
      quantity: 2,
      items: ["prod_123"],
    });
    expect(result.success).toBe(true);
  });

  it("accepts without items (any product)", () => {
    const result = BxgyCustomerBuysSchema.safeParse({
      quantity: 3,
    });
    expect(result.success).toBe(true);
  });

  it("rejects zero quantity", () => {
    const result = BxgyCustomerBuysSchema.safeParse({
      quantity: 0,
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative quantity", () => {
    const result = BxgyCustomerBuysSchema.safeParse({
      quantity: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects fractional quantity", () => {
    const result = BxgyCustomerBuysSchema.safeParse({
      quantity: 1.5,
    });
    expect(result.success).toBe(false);
  });
});

describe("BxgyCustomerGetsSchema", () => {
  it("accepts with percentage discount", () => {
    const result = BxgyCustomerGetsSchema.safeParse({
      quantity: 1,
      items: ["prod_456"],
      discountValue: { type: "percentage", percentage: 1.0 },
    });
    expect(result.success).toBe(true);
  });

  it("accepts with fixed amount discount", () => {
    const result = BxgyCustomerGetsSchema.safeParse({
      quantity: 1,
      discountValue: { type: "fixed_amount", amount: 5, currency: "USD" },
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid discount value type", () => {
    const result = BxgyCustomerGetsSchema.safeParse({
      quantity: 1,
      discountValue: { type: "free", percentage: 1 },
    });
    expect(result.success).toBe(false);
  });
});

describe("BxgyValueSchema", () => {
  it("accepts valid BXGY", () => {
    const result = BxgyValueSchema.safeParse({
      type: "bxgy",
      customerBuys: { quantity: 2, items: ["prod_1"] },
      customerGets: {
        quantity: 1,
        items: ["prod_2"],
        discountValue: { type: "percentage", percentage: 1.0 },
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing customerBuys", () => {
    const result = BxgyValueSchema.safeParse({
      type: "bxgy",
      customerGets: {
        quantity: 1,
        discountValue: { type: "percentage", percentage: 1 },
      },
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing customerGets", () => {
    const result = BxgyValueSchema.safeParse({
      type: "bxgy",
      customerBuys: { quantity: 2 },
    });
    expect(result.success).toBe(false);
  });
});

describe("ValueSchema (discriminated union)", () => {
  it("correctly discriminates percentage", () => {
    const result = ValueSchema.safeParse({
      type: "percentage",
      percentage: 0.5,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("percentage");
    }
  });

  it("correctly discriminates fixed_amount", () => {
    const result = ValueSchema.safeParse({
      type: "fixed_amount",
      amount: 10,
      currency: "USD",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("fixed_amount");
    }
  });

  it("correctly discriminates free_shipping", () => {
    const result = ValueSchema.safeParse({
      type: "free_shipping",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("free_shipping");
    }
  });

  it("correctly discriminates bxgy", () => {
    const result = ValueSchema.safeParse({
      type: "bxgy",
      customerBuys: { quantity: 2 },
      customerGets: {
        quantity: 1,
        discountValue: { type: "percentage", percentage: 1 },
      },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("bxgy");
    }
  });

  it("rejects unknown value type", () => {
    const result = ValueSchema.safeParse({
      type: "unknown_type",
      value: 42,
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty object", () => {
    const result = ValueSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
