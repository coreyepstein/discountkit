import { describe, it, expect } from "vitest";
import { VERSION } from "../index.js";

describe("@discountkit/react", () => {
  it("exports VERSION", () => {
    expect(VERSION).toBe("0.0.1");
  });
});
