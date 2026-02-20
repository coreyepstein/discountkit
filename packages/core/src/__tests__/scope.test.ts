import { describe, it, expect } from "vitest";
import {
  ScopeSchema,
  AllScopeSchema,
  ProductsScopeSchema,
  CollectionsScopeSchema,
  VariantsScopeSchema,
} from "../schemas/scope.js";

describe("AllScopeSchema", () => {
  it("accepts all scope", () => {
    const result = AllScopeSchema.safeParse({ type: "all" });
    expect(result.success).toBe(true);
  });

  it("rejects extra fields silently (strict not enforced)", () => {
    const result = AllScopeSchema.safeParse({ type: "all", ids: ["1"] });
    // Zod strips extra fields by default
    expect(result.success).toBe(true);
  });
});

describe("ProductsScopeSchema", () => {
  it("accepts valid products scope", () => {
    const result = ProductsScopeSchema.safeParse({
      type: "products",
      ids: ["prod_1", "prod_2"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.ids).toEqual(["prod_1", "prod_2"]);
    }
  });

  it("accepts with excluded products", () => {
    const result = ProductsScopeSchema.safeParse({
      type: "products",
      ids: ["prod_1"],
      excluded: ["prod_99"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.excluded).toEqual(["prod_99"]);
    }
  });

  it("accepts without excluded (optional)", () => {
    const result = ProductsScopeSchema.safeParse({
      type: "products",
      ids: ["prod_1"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.excluded).toBeUndefined();
    }
  });

  it("rejects empty ids array", () => {
    const result = ProductsScopeSchema.safeParse({
      type: "products",
      ids: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing ids", () => {
    const result = ProductsScopeSchema.safeParse({
      type: "products",
    });
    expect(result.success).toBe(false);
  });
});

describe("CollectionsScopeSchema", () => {
  it("accepts valid collections scope", () => {
    const result = CollectionsScopeSchema.safeParse({
      type: "collections",
      ids: ["col_1"],
    });
    expect(result.success).toBe(true);
  });

  it("accepts with excluded collections", () => {
    const result = CollectionsScopeSchema.safeParse({
      type: "collections",
      ids: ["col_1", "col_2"],
      excluded: ["col_99"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.excluded).toEqual(["col_99"]);
    }
  });

  it("rejects empty ids array", () => {
    const result = CollectionsScopeSchema.safeParse({
      type: "collections",
      ids: [],
    });
    expect(result.success).toBe(false);
  });
});

describe("VariantsScopeSchema", () => {
  it("accepts valid variants scope", () => {
    const result = VariantsScopeSchema.safeParse({
      type: "variants",
      ids: ["var_1", "var_2"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty ids array", () => {
    const result = VariantsScopeSchema.safeParse({
      type: "variants",
      ids: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing ids", () => {
    const result = VariantsScopeSchema.safeParse({
      type: "variants",
    });
    expect(result.success).toBe(false);
  });
});

describe("ScopeSchema (discriminated union)", () => {
  it("correctly discriminates all", () => {
    const result = ScopeSchema.safeParse({ type: "all" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("all");
    }
  });

  it("correctly discriminates products", () => {
    const result = ScopeSchema.safeParse({
      type: "products",
      ids: ["p1"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("products");
    }
  });

  it("correctly discriminates collections", () => {
    const result = ScopeSchema.safeParse({
      type: "collections",
      ids: ["c1"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("collections");
    }
  });

  it("correctly discriminates variants", () => {
    const result = ScopeSchema.safeParse({
      type: "variants",
      ids: ["v1"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("variants");
    }
  });

  it("rejects unknown scope type", () => {
    const result = ScopeSchema.safeParse({ type: "categories" });
    expect(result.success).toBe(false);
  });

  it("rejects empty object", () => {
    const result = ScopeSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
