import { describe, it, expect } from "vitest";
import { VERSION } from "../index.js";

describe("@discountkit/woocommerce", () => {
  it("exports VERSION", () => {
    expect(VERSION).toBe("0.0.1");
  });
});
