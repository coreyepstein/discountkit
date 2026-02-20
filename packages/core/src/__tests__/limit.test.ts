import { describe, it, expect } from "vitest";
import { LimitSchema, CombinesWithSchema } from "../schemas/limit.js";

describe("CombinesWithSchema", () => {
  it("accepts all true", () => {
    const result = CombinesWithSchema.safeParse({
      orderDiscounts: true,
      productDiscounts: true,
      shippingDiscounts: true,
    });
    expect(result.success).toBe(true);
  });

  it("accepts all false", () => {
    const result = CombinesWithSchema.safeParse({
      orderDiscounts: false,
      productDiscounts: false,
      shippingDiscounts: false,
    });
    expect(result.success).toBe(true);
  });

  it("accepts mixed values", () => {
    const result = CombinesWithSchema.safeParse({
      orderDiscounts: true,
      productDiscounts: false,
      shippingDiscounts: true,
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing orderDiscounts", () => {
    const result = CombinesWithSchema.safeParse({
      productDiscounts: true,
      shippingDiscounts: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing productDiscounts", () => {
    const result = CombinesWithSchema.safeParse({
      orderDiscounts: true,
      shippingDiscounts: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing shippingDiscounts", () => {
    const result = CombinesWithSchema.safeParse({
      orderDiscounts: true,
      productDiscounts: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-boolean values", () => {
    const result = CombinesWithSchema.safeParse({
      orderDiscounts: "yes",
      productDiscounts: true,
      shippingDiscounts: true,
    });
    expect(result.success).toBe(false);
  });
});

describe("LimitSchema", () => {
  it("accepts all optional fields omitted", () => {
    const result = LimitSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts with totalUses", () => {
    const result = LimitSchema.safeParse({ totalUses: 100 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.totalUses).toBe(100);
    }
  });

  it("accepts with usesPerCustomer", () => {
    const result = LimitSchema.safeParse({ usesPerCustomer: 1 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.usesPerCustomer).toBe(1);
    }
  });

  it("accepts with combinesWith", () => {
    const result = LimitSchema.safeParse({
      combinesWith: {
        orderDiscounts: true,
        productDiscounts: false,
        shippingDiscounts: true,
      },
    });
    expect(result.success).toBe(true);
  });

  it("accepts all fields together", () => {
    const result = LimitSchema.safeParse({
      totalUses: 50,
      usesPerCustomer: 2,
      combinesWith: {
        orderDiscounts: false,
        productDiscounts: false,
        shippingDiscounts: false,
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects zero totalUses", () => {
    const result = LimitSchema.safeParse({ totalUses: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects negative totalUses", () => {
    const result = LimitSchema.safeParse({ totalUses: -5 });
    expect(result.success).toBe(false);
  });

  it("rejects fractional totalUses", () => {
    const result = LimitSchema.safeParse({ totalUses: 10.5 });
    expect(result.success).toBe(false);
  });

  it("rejects zero usesPerCustomer", () => {
    const result = LimitSchema.safeParse({ usesPerCustomer: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects negative usesPerCustomer", () => {
    const result = LimitSchema.safeParse({ usesPerCustomer: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects fractional usesPerCustomer", () => {
    const result = LimitSchema.safeParse({ usesPerCustomer: 1.5 });
    expect(result.success).toBe(false);
  });
});
