import { describe, it, expect } from "vitest";
import { CodeSchema } from "../schemas/code.js";

describe("CodeSchema", () => {
  it("accepts static code", () => {
    const result = CodeSchema.safeParse({
      type: "static",
      code: "SAVE20",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("static");
      expect(result.data.code).toBe("SAVE20");
    }
  });

  it("accepts static code without code string (optional)", () => {
    const result = CodeSchema.safeParse({
      type: "static",
    });
    expect(result.success).toBe(true);
  });

  it("accepts dynamic with prefix", () => {
    const result = CodeSchema.safeParse({
      type: "dynamic",
      prefix: "SUMMER-",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.prefix).toBe("SUMMER-");
    }
  });

  it("accepts dynamic without prefix (optional)", () => {
    const result = CodeSchema.safeParse({
      type: "dynamic",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.prefix).toBeUndefined();
    }
  });

  it("accepts auto_apply", () => {
    const result = CodeSchema.safeParse({
      type: "auto_apply",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("auto_apply");
    }
  });

  it("accepts auto_apply without code or prefix", () => {
    const result = CodeSchema.safeParse({
      type: "auto_apply",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.code).toBeUndefined();
      expect(result.data.prefix).toBeUndefined();
    }
  });

  it("rejects invalid type", () => {
    const result = CodeSchema.safeParse({
      type: "manual",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing type", () => {
    const result = CodeSchema.safeParse({
      code: "SAVE20",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty object", () => {
    const result = CodeSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("accepts all fields together", () => {
    const result = CodeSchema.safeParse({
      type: "dynamic",
      code: "SUMMER-ABC123",
      prefix: "SUMMER-",
    });
    expect(result.success).toBe(true);
  });
});
