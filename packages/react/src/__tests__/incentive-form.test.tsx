/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import * as React from "react";
import { IncentiveForm, useIncentiveFormContext } from "../components/index.js";
import type { PlatformAdapter } from "@discountkit/core";
import { createMockAdapter } from "@discountkit/core";

afterEach(() => {
  cleanup();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createTestAdapter(
  overrides?: Partial<ReturnType<typeof createMockAdapter>>,
): PlatformAdapter<unknown> {
  const base = createMockAdapter();
  return { ...base, ...overrides } as PlatformAdapter<unknown>;
}

// A helper component that reads context and displays values
function ContextReader() {
  const ctx = useIncentiveFormContext();
  return (
    <div data-testid="context-reader">
      <span data-testid="title">{ctx.incentive.title}</span>
      <span data-testid="value-type">{ctx.incentive.value.type}</span>
      <span data-testid="scope-type">{ctx.incentive.scope.type}</span>
      <span data-testid="conditions-count">
        {ctx.incentive.conditions.length}
      </span>
      <span data-testid="code-type">{ctx.incentive.code.type}</span>
      <span data-testid="is-dirty">{String(ctx.isDirty)}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// IncentiveForm (root)
// ---------------------------------------------------------------------------

describe("IncentiveForm", () => {
  it("renders a form element by default", () => {
    render(
      <IncentiveForm>
        <span>child</span>
      </IncentiveForm>,
    );
    const form = document.querySelector("form");
    expect(form).toBeTruthy();
    expect(form!.getAttribute("data-dk-form")).toBe("");
  });

  it("provides context to children", () => {
    render(
      <IncentiveForm initial={{ title: "Test Discount" }}>
        <ContextReader />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("title").textContent).toBe("Test Discount");
  });

  it("provides default incentive when no initial provided", () => {
    render(
      <IncentiveForm>
        <ContextReader />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("title").textContent).toBe("Untitled Discount");
    expect(screen.getByTestId("value-type").textContent).toBe("percentage");
    expect(screen.getByTestId("scope-type").textContent).toBe("all");
    expect(screen.getByTestId("code-type").textContent).toBe("static");
  });

  it("calls onSubmit with valid incentive when form submitted", () => {
    const onSubmit = vi.fn();
    render(
      <IncentiveForm
        initial={{ title: "Submit Test" }}
        onSubmit={onSubmit}
      >
        <button type="submit">Submit</button>
      </IncentiveForm>,
    );
    fireEvent.click(screen.getByText("Submit"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]![0].title).toBe("Submit Test");
  });

  it("does not call onSubmit when validation fails", () => {
    const onSubmit = vi.fn();
    // Mutator sets an invalid value via render prop
    function InvalidSetter() {
      const ctx = useIncentiveFormContext();
      React.useEffect(() => {
        ctx.setField("value", {
          type: "percentage",
          percentage: 5,
        });
      }, []);
      return null;
    }
    render(
      <IncentiveForm onSubmit={onSubmit}>
        <InvalidSetter />
        <button type="submit">Submit</button>
      </IncentiveForm>,
    );
    fireEvent.click(screen.getByText("Submit"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("renders asChild with Slot", () => {
    render(
      <IncentiveForm asChild>
        <div data-testid="custom-root">
          <span>custom child</span>
        </div>
      </IncentiveForm>,
    );
    const customRoot = screen.getByTestId("custom-root");
    expect(customRoot.getAttribute("data-dk-form")).toBe("");
    expect(document.querySelector("form")).toBeNull();
  });

  it("throws when useIncentiveFormContext used outside provider", () => {
    function BadChild() {
      useIncentiveFormContext();
      return null;
    }
    expect(() => render(<BadChild />)).toThrow(
      "useIncentiveFormContext must be used within an <IncentiveForm>",
    );
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Value
// ---------------------------------------------------------------------------

describe("IncentiveForm.Value", () => {
  it("renders with data-dk-value and data-dk-value-type attributes", () => {
    render(
      <IncentiveForm initial={{ value: { type: "percentage", percentage: 0.2 } }}>
        <IncentiveForm.Value data-testid="value-section">
          <span>value content</span>
        </IncentiveForm.Value>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("value-section");
    expect(el.getAttribute("data-dk-value")).toBe("");
    expect(el.getAttribute("data-dk-value-type")).toBe("percentage");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Discount value");
  });

  it("provides value and onChange via render prop", () => {
    render(
      <IncentiveForm
        initial={{ value: { type: "percentage", percentage: 0.25 } }}
      >
        <IncentiveForm.Value
          data-testid="value-section"
          render={({ value, onChange }) => (
            <div>
              <span data-testid="value-display">
                {value.type === "percentage" ? value.percentage : "N/A"}
              </span>
              <button
                onClick={() =>
                  onChange({
                    type: "fixed_amount",
                    amount: 10,
                    currency: "USD",
                  })
                }
              >
                Switch to fixed
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("value-display").textContent).toBe("0.25");
    fireEvent.click(screen.getByText("Switch to fixed"));
    // After changing, data attribute should update
    expect(
      screen.getByTestId("value-section").getAttribute("data-dk-value-type"),
    ).toBe("fixed_amount");
  });

  it("renders asChild", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Value asChild>
          <section data-testid="custom-value">content</section>
        </IncentiveForm.Value>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("custom-value");
    expect(el.tagName).toBe("SECTION");
    expect(el.getAttribute("data-dk-value")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Scope
// ---------------------------------------------------------------------------

describe("IncentiveForm.Scope", () => {
  it("renders with data-dk-scope and data-dk-scope-type", () => {
    render(
      <IncentiveForm initial={{ scope: { type: "all" } }}>
        <IncentiveForm.Scope data-testid="scope-section">
          <span>scope</span>
        </IncentiveForm.Scope>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("scope-section");
    expect(el.getAttribute("data-dk-scope")).toBe("");
    expect(el.getAttribute("data-dk-scope-type")).toBe("all");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Discount scope");
  });

  it("updates scope via render prop onChange", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Scope
          data-testid="scope-section"
          render={({ scope, onChange }) => (
            <div>
              <span data-testid="scope-display">{scope.type}</span>
              <button
                onClick={() =>
                  onChange({ type: "products", ids: ["prod_1"] })
                }
              >
                Products
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("scope-display").textContent).toBe("all");
    fireEvent.click(screen.getByText("Products"));
    expect(
      screen.getByTestId("scope-section").getAttribute("data-dk-scope-type"),
    ).toBe("products");
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Conditions
// ---------------------------------------------------------------------------

describe("IncentiveForm.Conditions", () => {
  it("renders with data-dk-conditions and count", () => {
    render(
      <IncentiveForm
        initial={{
          conditions: [{ type: "minimum_quantity", quantity: 3 }],
        }}
      >
        <IncentiveForm.Conditions data-testid="conditions-section">
          <span>conditions</span>
        </IncentiveForm.Conditions>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("conditions-section");
    expect(el.getAttribute("data-dk-conditions")).toBe("");
    expect(el.getAttribute("data-dk-conditions-count")).toBe("1");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Discount conditions");
  });

  it("updates conditions via render prop", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Conditions
          data-testid="conditions-section"
          render={({ conditions, onChange }) => (
            <div>
              <span data-testid="count">{conditions.length}</span>
              <button
                onClick={() =>
                  onChange([
                    ...conditions,
                    { type: "minimum_quantity", quantity: 5 },
                  ])
                }
              >
                Add
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("count").textContent).toBe("0");
    fireEvent.click(screen.getByText("Add"));
    expect(
      screen
        .getByTestId("conditions-section")
        .getAttribute("data-dk-conditions-count"),
    ).toBe("1");
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Limits
// ---------------------------------------------------------------------------

describe("IncentiveForm.Limits", () => {
  it("renders with data-dk-limits", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Limits data-testid="limits-section">
          <span>limits</span>
        </IncentiveForm.Limits>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("limits-section");
    expect(el.getAttribute("data-dk-limits")).toBe("");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Usage limits");
  });

  it("updates limit via render prop", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Limits
          render={({ limit, onChange }) => (
            <div>
              <span data-testid="total-uses">
                {limit.totalUses ?? "unlimited"}
              </span>
              <button onClick={() => onChange({ ...limit, totalUses: 100 })}>
                Set 100
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("total-uses").textContent).toBe("unlimited");
    fireEvent.click(screen.getByText("Set 100"));
    expect(screen.getByTestId("total-uses").textContent).toBe("100");
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Schedule
// ---------------------------------------------------------------------------

describe("IncentiveForm.Schedule", () => {
  it("renders with data-dk-schedule", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Schedule data-testid="schedule-section">
          <span>schedule</span>
        </IncentiveForm.Schedule>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("schedule-section");
    expect(el.getAttribute("data-dk-schedule")).toBe("");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Schedule");
  });

  it("updates schedule via render prop", () => {
    const startDate = new Date("2025-06-01T00:00:00Z");
    render(
      <IncentiveForm initial={{ schedule: { startsAt: startDate } }}>
        <IncentiveForm.Schedule
          render={({ schedule, onChange }) => (
            <div>
              <span data-testid="start">
                {schedule.startsAt.toISOString()}
              </span>
              <button
                onClick={() =>
                  onChange({
                    ...schedule,
                    endsAt: new Date("2025-12-31T00:00:00Z"),
                  })
                }
              >
                Set end
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("start").textContent).toBe(
      "2025-06-01T00:00:00.000Z",
    );
    fireEvent.click(screen.getByText("Set end"));
    // Should still show start date (unchanged)
    expect(screen.getByTestId("start").textContent).toBe(
      "2025-06-01T00:00:00.000Z",
    );
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Code
// ---------------------------------------------------------------------------

describe("IncentiveForm.Code", () => {
  it("renders with data-dk-code and data-dk-code-type", () => {
    render(
      <IncentiveForm
        initial={{ code: { type: "static", code: "SAVE20" } }}
      >
        <IncentiveForm.Code data-testid="code-section">
          <span>code</span>
        </IncentiveForm.Code>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("code-section");
    expect(el.getAttribute("data-dk-code")).toBe("");
    expect(el.getAttribute("data-dk-code-type")).toBe("static");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Discount code");
  });

  it("updates code via render prop", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Code
          data-testid="code-section"
          render={({ code, onChange }) => (
            <div>
              <span data-testid="code-value">{code.code ?? "none"}</span>
              <button
                onClick={() =>
                  onChange({ type: "static", code: "WINTER50" })
                }
              >
                Set code
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    fireEvent.click(screen.getByText("Set code"));
    expect(screen.getByTestId("code-value").textContent).toBe("WINTER50");
  });

  it("updates code type attribute when switching to auto_apply", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Code
          data-testid="code-section"
          render={({ onChange }) => (
            <button onClick={() => onChange({ type: "auto_apply" })}>
              Auto
            </button>
          )}
        />
      </IncentiveForm>,
    );
    fireEvent.click(screen.getByText("Auto"));
    expect(
      screen.getByTestId("code-section").getAttribute("data-dk-code-type"),
    ).toBe("auto_apply");
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Subscription
// ---------------------------------------------------------------------------

describe("IncentiveForm.Subscription", () => {
  it("renders with data-dk-subscription and boolean attributes", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Subscription data-testid="sub-section">
          <span>subscription</span>
        </IncentiveForm.Subscription>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("sub-section");
    expect(el.getAttribute("data-dk-subscription")).toBe("");
    expect(el.getAttribute("data-dk-one-time")).toBe("true");
    expect(el.getAttribute("data-dk-recurring")).toBe("false");
    expect(el.getAttribute("role")).toBe("group");
    expect(el.getAttribute("aria-label")).toBe("Subscription settings");
  });

  it("updates subscription via render prop", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Subscription
          data-testid="sub-section"
          render={({ subscription, onChange }) => (
            <div>
              <span data-testid="recurring">
                {String(subscription.appliesOnSubscription)}
              </span>
              <button
                onClick={() =>
                  onChange({ ...subscription, appliesOnSubscription: true })
                }
              >
                Enable recurring
              </button>
            </div>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("recurring").textContent).toBe("false");
    fireEvent.click(screen.getByText("Enable recurring"));
    expect(screen.getByTestId("recurring").textContent).toBe("true");
    expect(
      screen.getByTestId("sub-section").getAttribute("data-dk-recurring"),
    ).toBe("true");
  });
});

// ---------------------------------------------------------------------------
// IncentiveForm.Capabilities
// ---------------------------------------------------------------------------

describe("IncentiveForm.Capabilities", () => {
  it("renders null result when no adapter provided", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Capabilities
          data-testid="cap-section"
          render={({ result }) => (
            <span data-testid="result">
              {result === null ? "no-adapter" : "has-result"}
            </span>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("result").textContent).toBe("no-adapter");
    const el = screen.getByTestId("cap-section");
    expect(el.getAttribute("data-dk-capabilities")).toBe("");
    expect(el.getAttribute("data-dk-valid")).toBeNull();
    expect(el.getAttribute("role")).toBe("status");
    expect(el.getAttribute("aria-live")).toBe("polite");
  });

  it("renders validation result when adapter is provided", () => {
    const adapter = createTestAdapter({
      validateCapabilities: () => ({
        valid: true,
        warnings: [],
        errors: [],
      }),
    });
    render(
      <IncentiveForm adapter={adapter}>
        <IncentiveForm.Capabilities
          data-testid="cap-section"
          render={({ result }) => (
            <span data-testid="valid">
              {result ? String(result.valid) : "none"}
            </span>
          )}
        />
      </IncentiveForm>,
    );
    expect(screen.getByTestId("valid").textContent).toBe("true");
    const el = screen.getByTestId("cap-section");
    expect(el.getAttribute("data-dk-valid")).toBe("true");
    expect(el.getAttribute("data-dk-warning-count")).toBe("0");
    expect(el.getAttribute("data-dk-error-count")).toBe("0");
  });

  it("displays warnings and errors from adapter validation", () => {
    const adapter = createTestAdapter({
      validateCapabilities: () => ({
        valid: false,
        warnings: [
          { feature: "code.dynamic", message: "Dynamic codes not supported" },
        ],
        errors: [
          { feature: "value.bxgy", message: "BXGY not supported" },
        ],
      }),
    });
    render(
      <IncentiveForm adapter={adapter}>
        <IncentiveForm.Capabilities
          data-testid="cap-section"
          render={({ result }) => (
            <div>
              {result?.warnings.map((w) => (
                <span key={w.feature} data-testid="warning">
                  {w.message}
                </span>
              ))}
              {result?.errors.map((e) => (
                <span key={e.feature} data-testid="error">
                  {e.message}
                </span>
              ))}
            </div>
          )}
        />
      </IncentiveForm>,
    );
    const el = screen.getByTestId("cap-section");
    expect(el.getAttribute("data-dk-valid")).toBe("false");
    expect(el.getAttribute("data-dk-warning-count")).toBe("1");
    expect(el.getAttribute("data-dk-error-count")).toBe("1");
    expect(screen.getByTestId("warning").textContent).toBe(
      "Dynamic codes not supported",
    );
    expect(screen.getByTestId("error").textContent).toBe(
      "BXGY not supported",
    );
  });
});

// ---------------------------------------------------------------------------
// Slot / asChild
// ---------------------------------------------------------------------------

describe("Slot (asChild pattern)", () => {
  it("merges data attributes onto child element", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Value asChild>
          <section data-testid="custom" className="my-class">
            content
          </section>
        </IncentiveForm.Value>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("custom");
    expect(el.tagName).toBe("SECTION");
    expect(el.getAttribute("data-dk-value")).toBe("");
    expect(el.className).toContain("my-class");
    expect(el.getAttribute("role")).toBe("group");
  });

  it("composes className when both slot and child provide it", () => {
    render(
      <IncentiveForm>
        <IncentiveForm.Scope asChild className="slot-class">
          <div data-testid="el" className="child-class">
            content
          </div>
        </IncentiveForm.Scope>
      </IncentiveForm>,
    );
    const el = screen.getByTestId("el");
    expect(el.className).toContain("slot-class");
    expect(el.className).toContain("child-class");
  });
});

// ---------------------------------------------------------------------------
// Full compound composition
// ---------------------------------------------------------------------------

describe("Full compound composition", () => {
  it("renders all sub-components together", () => {
    const onSubmit = vi.fn();
    render(
      <IncentiveForm
        initial={{
          title: "Full Test",
          value: { type: "percentage", percentage: 0.15 },
          scope: { type: "all" },
          conditions: [],
          code: { type: "static", code: "TEST15" },
          subscription: {
            appliesOnOneTimePurchase: true,
            appliesOnSubscription: false,
          },
        }}
        onSubmit={onSubmit}
      >
        <IncentiveForm.Value data-testid="value" />
        <IncentiveForm.Scope data-testid="scope" />
        <IncentiveForm.Conditions data-testid="conditions" />
        <IncentiveForm.Limits data-testid="limits" />
        <IncentiveForm.Schedule data-testid="schedule" />
        <IncentiveForm.Code data-testid="code" />
        <IncentiveForm.Subscription data-testid="subscription" />
        <IncentiveForm.Capabilities data-testid="capabilities" />
        <button type="submit">Create</button>
      </IncentiveForm>,
    );

    // Verify all sections rendered with correct attributes
    expect(
      screen.getByTestId("value").getAttribute("data-dk-value"),
    ).toBe("");
    expect(
      screen.getByTestId("scope").getAttribute("data-dk-scope"),
    ).toBe("");
    expect(
      screen
        .getByTestId("conditions")
        .getAttribute("data-dk-conditions"),
    ).toBe("");
    expect(
      screen.getByTestId("limits").getAttribute("data-dk-limits"),
    ).toBe("");
    expect(
      screen
        .getByTestId("schedule")
        .getAttribute("data-dk-schedule"),
    ).toBe("");
    expect(
      screen.getByTestId("code").getAttribute("data-dk-code"),
    ).toBe("");
    expect(
      screen
        .getByTestId("subscription")
        .getAttribute("data-dk-subscription"),
    ).toBe("");
    expect(
      screen
        .getByTestId("capabilities")
        .getAttribute("data-dk-capabilities"),
    ).toBe("");

    // Submit the form
    fireEvent.click(screen.getByText("Create"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]![0].title).toBe("Full Test");
  });
});
