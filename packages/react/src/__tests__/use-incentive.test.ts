import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useIncentive } from "../use-incentive.js";

describe("useIncentive", () => {
  it("initializes with default incentive when no args provided", () => {
    const { result } = renderHook(() => useIncentive());

    expect(result.current.incentive.title).toBe("Untitled Discount");
    expect(result.current.incentive.status).toBe("draft");
    expect(result.current.incentive.value).toEqual({
      type: "percentage",
      percentage: 0.1,
    });
    expect(result.current.incentive.scope).toEqual({ type: "all" });
    expect(result.current.isDirty).toBe(false);
    expect(result.current.errors).toEqual([]);
  });

  it("initializes with provided partial overrides", () => {
    const { result } = renderHook(() =>
      useIncentive({
        title: "Summer Sale",
        value: { type: "percentage", percentage: 0.25 },
      }),
    );

    expect(result.current.incentive.title).toBe("Summer Sale");
    expect(result.current.incentive.value).toEqual({
      type: "percentage",
      percentage: 0.25,
    });
    // Other fields should still have defaults
    expect(result.current.incentive.status).toBe("draft");
  });

  it("setField updates a single field and marks dirty", () => {
    const { result } = renderHook(() => useIncentive());

    act(() => {
      result.current.setField("title", "New Title");
    });

    expect(result.current.incentive.title).toBe("New Title");
    expect(result.current.isDirty).toBe(true);
  });

  it("setIncentive replaces entire incentive and marks dirty", () => {
    const { result } = renderHook(() => useIncentive());

    const newIncentive = {
      ...result.current.incentive,
      title: "Replaced",
      status: "active" as const,
    };

    act(() => {
      result.current.setIncentive(newIncentive);
    });

    expect(result.current.incentive.title).toBe("Replaced");
    expect(result.current.incentive.status).toBe("active");
    expect(result.current.isDirty).toBe(true);
  });

  it("reset restores initial state and clears dirty/errors", () => {
    const { result } = renderHook(() =>
      useIncentive({ title: "Original" }),
    );

    act(() => {
      result.current.setField("title", "Modified");
    });
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.reset();
    });

    expect(result.current.incentive.title).toBe("Original");
    expect(result.current.isDirty).toBe(false);
    expect(result.current.errors).toEqual([]);
  });

  it("validate returns true for valid incentive", () => {
    const { result } = renderHook(() =>
      useIncentive({ title: "Valid Discount" }),
    );

    let isValid = false;
    act(() => {
      isValid = result.current.validate();
    });

    expect(isValid).toBe(true);
    expect(result.current.errors).toEqual([]);
  });

  it("validate returns false and populates errors for invalid incentive", () => {
    const { result } = renderHook(() => useIncentive());

    // Set an invalid value (percentage out of range)
    act(() => {
      result.current.setField("value", {
        type: "percentage",
        percentage: 5,
      });
    });

    let isValid = true;
    act(() => {
      isValid = result.current.validate();
    });

    expect(isValid).toBe(false);
    expect(result.current.errors.length).toBeGreaterThan(0);
    expect(result.current.errors[0]!.field).toContain("value");
  });

  it("setField updates scope correctly", () => {
    const { result } = renderHook(() => useIncentive());

    act(() => {
      result.current.setField("scope", {
        type: "products",
        ids: ["prod_1", "prod_2"],
      });
    });

    expect(result.current.incentive.scope).toEqual({
      type: "products",
      ids: ["prod_1", "prod_2"],
    });
  });

  it("setField updates code correctly", () => {
    const { result } = renderHook(() => useIncentive());

    act(() => {
      result.current.setField("code", {
        type: "static",
        code: "SAVE20",
      });
    });

    expect(result.current.incentive.code).toEqual({
      type: "static",
      code: "SAVE20",
    });
  });
});
