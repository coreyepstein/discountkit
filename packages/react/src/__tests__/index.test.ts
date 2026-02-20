import { describe, it, expect } from "vitest";
import {
  VERSION,
  useIncentive,
  useDiscountAdapter,
  useProductSearch,
  useCapabilityCheck,
  useCodeGenerator,
  Slot,
  IncentiveForm,
  useIncentiveFormContext,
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

  it("exports compound components", () => {
    expect(typeof Slot).toBe("object"); // forwardRef returns object
    expect(typeof IncentiveForm).toBe("object");
    expect(typeof useIncentiveFormContext).toBe("function");
  });

  it("exports IncentiveForm sub-components", () => {
    expect(typeof IncentiveForm.Value).toBe("object");
    expect(typeof IncentiveForm.Scope).toBe("object");
    expect(typeof IncentiveForm.Conditions).toBe("object");
    expect(typeof IncentiveForm.Limits).toBe("object");
    expect(typeof IncentiveForm.Schedule).toBe("object");
    expect(typeof IncentiveForm.Code).toBe("object");
    expect(typeof IncentiveForm.Subscription).toBe("object");
    expect(typeof IncentiveForm.Capabilities).toBe("object");
  });
});
