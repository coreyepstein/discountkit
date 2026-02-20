import { describe, it, expect } from "vitest";
import { VERSION, ThemeProvider, useTheme, StyledIncentiveForm } from "../index.js";

describe("@discountkit/ui exports", () => {
  it("exports VERSION", () => {
    expect(VERSION).toBe("0.0.1");
  });

  it("exports ThemeProvider", () => {
    expect(ThemeProvider).toBeDefined();
    expect(typeof ThemeProvider).toBe("function");
  });

  it("exports useTheme", () => {
    expect(useTheme).toBeDefined();
    expect(typeof useTheme).toBe("function");
  });

  it("exports StyledIncentiveForm with all sub-components", () => {
    expect(StyledIncentiveForm).toBeDefined();
    expect(StyledIncentiveForm.Value).toBeDefined();
    expect(StyledIncentiveForm.Scope).toBeDefined();
    expect(StyledIncentiveForm.Conditions).toBeDefined();
    expect(StyledIncentiveForm.Limits).toBeDefined();
    expect(StyledIncentiveForm.Schedule).toBeDefined();
    expect(StyledIncentiveForm.Code).toBeDefined();
    expect(StyledIncentiveForm.Subscription).toBeDefined();
    expect(StyledIncentiveForm.Capabilities).toBeDefined();
  });
});
