import { describe, it, expect } from "vitest";
import {
  VERSION,
  useIncentive,
  useDiscountAdapter,
  useProductSearch,
  useCapabilityCheck,
  useCodeGenerator,
} from "../index.js";

describe("@discountkit/react", () => {
  it("exports VERSION", () => {
    expect(VERSION).toBe("0.0.1");
  });

  it("exports all hooks", () => {
    expect(typeof useIncentive).toBe("function");
    expect(typeof useDiscountAdapter).toBe("function");
    expect(typeof useProductSearch).toBe("function");
    expect(typeof useCapabilityCheck).toBe("function");
    expect(typeof useCodeGenerator).toBe("function");
  });
});
