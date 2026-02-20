import { describe, it, expect } from "vitest";
import { VERSION } from "../index.js";

describe("@discountkit/shopify", () => {
  it("exports VERSION", () => {
    expect(VERSION).toBe("0.0.1");
  });
});
