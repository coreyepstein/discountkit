import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { createMockAdapter, createIncentive } from "@discountkit/core";
import { useCapabilityCheck } from "../use-capability-check.js";

describe("useCapabilityCheck", () => {
  it("returns valid for fully-supported incentive", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({ title: "Basic Discount" });

    const { result } = renderHook(() =>
      useCapabilityCheck(adapter, incentive),
    );

    expect(result.current.valid).toBe(true);
    expect(result.current.warnings).toEqual([]);
    expect(result.current.errors).toEqual([]);
    expect(result.current.issueCount).toBe(0);
  });

  it("returns warnings from adapter validation", () => {
    const adapter = createMockAdapter({
      validationResult: {
        valid: true,
        warnings: [
          {
            feature: "code.dynamic",
            message: "Dynamic codes not supported",
          },
        ],
        errors: [],
      },
    });
    const incentive = createIncentive({
      code: { type: "dynamic", prefix: "DYN-" },
    });

    const { result } = renderHook(() =>
      useCapabilityCheck(adapter, incentive),
    );

    expect(result.current.valid).toBe(true);
    expect(result.current.warnings).toHaveLength(1);
    expect(result.current.warnings[0]!.feature).toBe("code.dynamic");
    expect(result.current.errors).toEqual([]);
    expect(result.current.issueCount).toBe(1);
  });

  it("returns errors for unsupported features", () => {
    const adapter = createMockAdapter({
      validationResult: {
        valid: false,
        warnings: [],
        errors: [
          {
            feature: "value.bxgy",
            message: "BXGY discounts not supported on this platform",
          },
        ],
      },
    });
    const incentive = createIncentive({
      value: {
        type: "bxgy",
        customerBuys: { quantity: 2 },
        customerGets: {
          quantity: 1,
          discountValue: { type: "percentage", percentage: 1 },
        },
      },
    });

    const { result } = renderHook(() =>
      useCapabilityCheck(adapter, incentive),
    );

    expect(result.current.valid).toBe(false);
    expect(result.current.errors).toHaveLength(1);
    expect(result.current.errors[0]!.feature).toBe("value.bxgy");
    expect(result.current.issueCount).toBe(1);
  });

  it("computes issueCount as sum of warnings and errors", () => {
    const adapter = createMockAdapter({
      validationResult: {
        valid: false,
        warnings: [
          {
            feature: "subscription",
            message: "Subscription not supported",
          },
          {
            feature: "code.auto_apply",
            message: "Auto-apply not supported",
          },
        ],
        errors: [
          { feature: "value.bxgy", message: "BXGY not supported" },
        ],
      },
    });
    const incentive = createIncentive();

    const { result } = renderHook(() =>
      useCapabilityCheck(adapter, incentive),
    );

    expect(result.current.issueCount).toBe(3);
    expect(result.current.warnings).toHaveLength(2);
    expect(result.current.errors).toHaveLength(1);
  });

  it("re-validates when incentive changes", () => {
    const adapter = createMockAdapter();
    const incentiveA = createIncentive({ title: "A" });
    const incentiveB = createIncentive({ title: "B" });

    const { result, rerender } = renderHook(
      ({ incentive }) => useCapabilityCheck(adapter, incentive),
      { initialProps: { incentive: incentiveA } },
    );

    expect(result.current.valid).toBe(true);

    rerender({ incentive: incentiveB });

    expect(result.current.valid).toBe(true);
  });
});
