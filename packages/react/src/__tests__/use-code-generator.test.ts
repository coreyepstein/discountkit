import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCodeGenerator } from "../use-code-generator.js";

describe("useCodeGenerator", () => {
  it("generates a code on initialization", () => {
    const { result } = renderHook(() => useCodeGenerator());

    expect(result.current.code).toBeTruthy();
    expect(result.current.code.length).toBe(8); // default length
    expect(result.current.prefix).toBe("");
  });

  it("uses prefix in generated code", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ prefix: "SUMMER-" }),
    );

    expect(result.current.code.startsWith("SUMMER-")).toBe(true);
    expect(result.current.code.length).toBe(7 + 8); // prefix + default length
    expect(result.current.prefix).toBe("SUMMER-");
  });

  it("respects custom length", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ length: 4 }),
    );

    expect(result.current.code.length).toBe(4);
  });

  it("respects custom length with prefix", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ prefix: "X-", length: 6 }),
    );

    expect(result.current.code.length).toBe(2 + 6); // prefix + length
    expect(result.current.code.startsWith("X-")).toBe(true);
  });

  it("generate produces a new code", () => {
    const { result } = renderHook(() => useCodeGenerator());

    const firstCode = result.current.code;

    // Generate many times — at least one should differ (probabilistic but practically certain)
    let different = false;
    for (let i = 0; i < 10; i++) {
      act(() => {
        result.current.generate();
      });
      if (result.current.code !== firstCode) {
        different = true;
        break;
      }
    }

    expect(different).toBe(true);
  });

  it("setCode overrides the generated code", () => {
    const { result } = renderHook(() => useCodeGenerator());

    act(() => {
      result.current.setCode("CUSTOM-CODE");
    });

    expect(result.current.code).toBe("CUSTOM-CODE");
  });

  it("setPrefix updates prefix and regenerates code", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ prefix: "OLD-" }),
    );

    expect(result.current.prefix).toBe("OLD-");
    expect(result.current.code.startsWith("OLD-")).toBe(true);

    act(() => {
      result.current.setPrefix("NEW-");
    });

    expect(result.current.prefix).toBe("NEW-");
    expect(result.current.code.startsWith("NEW-")).toBe(true);
  });

  it("generates uppercase alphanumeric by default", () => {
    const { result } = renderHook(() => useCodeGenerator({ length: 20 }));

    // All characters should be uppercase alphanumeric
    expect(result.current.code).toMatch(/^[A-Z0-9]+$/);
  });

  it("generates alpha-only when charset is alpha", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ charset: "alpha", length: 20 }),
    );

    expect(result.current.code).toMatch(/^[A-Z]+$/);
  });

  it("generates numeric-only when charset is numeric", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ charset: "numeric", length: 20 }),
    );

    expect(result.current.code).toMatch(/^[0-9]+$/);
  });

  it("generates lowercase when uppercase is false", () => {
    const { result } = renderHook(() =>
      useCodeGenerator({ uppercase: false, length: 20 }),
    );

    expect(result.current.code).toMatch(/^[a-z0-9]+$/);
  });
});
