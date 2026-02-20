import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import * as React from "react";
import { StyledIncentiveForm } from "../styled-form.js";
import { ThemeProvider } from "../theme.js";
import type { PlatformAdapter, ValidationResult } from "@discountkit/core";

afterEach(() => {
  cleanup();
});

/**
 * Helper to wrap component in ThemeProvider.
 */
function renderStyled(ui: React.ReactElement) {
  return render(<ThemeProvider defaultTheme="light">{ui}</ThemeProvider>);
}

describe("StyledIncentiveForm", () => {
  it("renders a form with data-dk-styled attribute", () => {
    const { container } = renderStyled(
      <StyledIncentiveForm>
        <span>child</span>
      </StyledIncentiveForm>,
    );

    const form = container.querySelector("form[data-dk-styled]");
    expect(form).toBeTruthy();
  });

  it("renders with custom className", () => {
    const { container } = renderStyled(
      <StyledIncentiveForm className="my-class">
        <span>child</span>
      </StyledIncentiveForm>,
    );

    const form = container.querySelector("form.dk-styled-form.my-class");
    expect(form).toBeTruthy();
  });

  it("calls onSubmit with incentive on form submit", async () => {
    const onSubmit = vi.fn();

    const { container } = renderStyled(
      <StyledIncentiveForm
        initial={{ title: "Test" }}
        onSubmit={onSubmit}
      >
        <button type="submit">Submit</button>
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.submit(container.querySelector("form")!);
    });

    expect(onSubmit).toHaveBeenCalled();
    expect(onSubmit.mock.calls[0][0]).toHaveProperty("title", "Test");
  });
});

describe("StyledIncentiveForm.Value", () => {
  it("renders value section with radio cards", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Value />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Discount Type")).toBeTruthy();
    expect(screen.getByText("Percentage")).toBeTruthy();
    expect(screen.getByText("Fixed Amount")).toBeTruthy();
    expect(screen.getByText("Free Shipping")).toBeTruthy();
    expect(screen.getByText("Buy X Get Y")).toBeTruthy();
  });

  it("shows percentage slider by default", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Value />
      </StyledIncentiveForm>,
    );

    expect(screen.getByLabelText("Discount percentage")).toBeTruthy();
  });

  it("switches to fixed amount inputs when selected", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Value />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("Fixed Amount"));
    });

    expect(screen.getByLabelText("Discount amount")).toBeTruthy();
    expect(screen.getByLabelText("Currency code")).toBeTruthy();
  });

  it("switches to free shipping inputs when selected", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Value />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("Free Shipping"));
    });

    expect(screen.getByLabelText("Maximum shipping price")).toBeTruthy();
  });

  it("switches to BXGY inputs when selected", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Value />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("Buy X Get Y"));
    });

    expect(screen.getByLabelText("Buy quantity")).toBeTruthy();
    expect(screen.getByLabelText("Get quantity")).toBeTruthy();
  });
});

describe("StyledIncentiveForm.Scope", () => {
  it("renders scope section with radio cards", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Scope />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Applies To")).toBeTruthy();
    expect(screen.getByText("All Products")).toBeTruthy();
    expect(screen.getByText("Specific Products")).toBeTruthy();
    expect(screen.getByText("Collections")).toBeTruthy();
    expect(screen.getByText("Variants")).toBeTruthy();
  });

  it("shows hint when non-all scope selected", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Scope />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("Specific Products"));
    });

    expect(
      screen.getByText(/render prop.*product\/collection search/),
    ).toBeTruthy();
  });
});

describe("StyledIncentiveForm.Conditions", () => {
  it("renders empty state", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Conditions />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Conditions")).toBeTruthy();
    expect(
      screen.getByText(/No conditions set/),
    ).toBeTruthy();
  });

  it("adds a condition when button clicked", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Conditions />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("+ Add condition"));
    });

    expect(screen.getByText("minimum subtotal")).toBeTruthy();
  });

  it("removes a condition when remove button clicked", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Conditions />
      </StyledIncentiveForm>,
    );

    // Add a condition first
    act(() => {
      fireEvent.click(screen.getByText("+ Add condition"));
    });

    expect(screen.getByText("minimum subtotal")).toBeTruthy();

    // Remove it
    act(() => {
      fireEvent.click(
        screen.getByLabelText("Remove minimum_subtotal condition"),
      );
    });

    expect(screen.queryByText("minimum subtotal")).toBeFalsy();
  });
});

describe("StyledIncentiveForm.Limits", () => {
  it("renders limits section with toggles", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Limits />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Usage Limits")).toBeTruthy();
    expect(screen.getByLabelText("Total uses limit")).toBeTruthy();
    expect(screen.getByLabelText("Uses per customer limit")).toBeTruthy();
    expect(screen.getByText("Combines With")).toBeTruthy();
    expect(screen.getByText("Order discounts")).toBeTruthy();
    expect(screen.getByText("Product discounts")).toBeTruthy();
    expect(screen.getByText("Shipping discounts")).toBeTruthy();
  });
});

describe("StyledIncentiveForm.Schedule", () => {
  it("renders schedule section with date inputs", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Schedule />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Schedule")).toBeTruthy();
    expect(screen.getByLabelText("Start date")).toBeTruthy();
    expect(screen.getByLabelText("End date")).toBeTruthy();
  });
});

describe("StyledIncentiveForm.Code", () => {
  it("renders code section with radio cards", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Code />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Discount Code")).toBeTruthy();
    expect(screen.getByText("Static Code")).toBeTruthy();
    expect(screen.getByText("Dynamic (Auto-generated)")).toBeTruthy();
    expect(screen.getByText("Auto-Apply")).toBeTruthy();
  });

  it("shows code input for static type", () => {
    const { container } = renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Code />
      </StyledIncentiveForm>,
    );

    // Static is default -- find the text input specifically
    const codeInput = container.querySelector('input[aria-label="Discount code"]');
    expect(codeInput).toBeTruthy();
  });

  it("shows prefix input for dynamic type", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Code />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("Dynamic (Auto-generated)"));
    });

    expect(screen.getByLabelText("Code prefix")).toBeTruthy();
  });

  it("shows auto-apply message for auto_apply type", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Code />
      </StyledIncentiveForm>,
    );

    act(() => {
      fireEvent.click(screen.getByText("Auto-Apply"));
    });

    expect(
      screen.getByText(/automatically applied at checkout/),
    ).toBeTruthy();
  });
});

describe("StyledIncentiveForm.Subscription", () => {
  it("renders subscription section with toggles", () => {
    renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Subscription />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Purchase Type")).toBeTruthy();
    expect(screen.getByText("One-time purchases")).toBeTruthy();
    expect(screen.getByText("Subscriptions")).toBeTruthy();
  });
});

describe("StyledIncentiveForm.Capabilities", () => {
  it("renders nothing when no adapter provided", () => {
    const { container } = renderStyled(
      <StyledIncentiveForm>
        <StyledIncentiveForm.Capabilities />
      </StyledIncentiveForm>,
    );

    // Should render the wrapper but no badges
    expect(
      container.querySelector(".dk-capability-badge"),
    ).toBeFalsy();
  });

  it("renders success badge when all features supported", () => {
    const mockAdapter: Partial<PlatformAdapter<unknown>> = {
      validateCapabilities: (): ValidationResult => ({
        valid: true,
        warnings: [],
        errors: [],
      }),
    };

    renderStyled(
      <StyledIncentiveForm adapter={mockAdapter as PlatformAdapter<unknown>}>
        <StyledIncentiveForm.Capabilities />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("All features supported")).toBeTruthy();
  });

  it("renders warning and error badges", () => {
    const mockAdapter: Partial<PlatformAdapter<unknown>> = {
      validateCapabilities: (): ValidationResult => ({
        valid: false,
        warnings: [
          {
            feature: "dynamic_codes",
            message: "Dynamic codes not supported",
          },
        ],
        errors: [
          {
            feature: "bxgy",
            message: "BXGY not supported",
          },
        ],
      }),
    };

    renderStyled(
      <StyledIncentiveForm adapter={mockAdapter as PlatformAdapter<unknown>}>
        <StyledIncentiveForm.Capabilities />
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Dynamic codes not supported")).toBeTruthy();
    expect(screen.getByText("BXGY not supported")).toBeTruthy();
  });
});

describe("Full form composition", () => {
  it("renders all sub-components together", () => {
    renderStyled(
      <StyledIncentiveForm initial={{ title: "Test Discount" }}>
        <StyledIncentiveForm.Value />
        <StyledIncentiveForm.Scope />
        <StyledIncentiveForm.Conditions />
        <StyledIncentiveForm.Limits />
        <StyledIncentiveForm.Schedule />
        <StyledIncentiveForm.Code />
        <StyledIncentiveForm.Subscription />
        <StyledIncentiveForm.Capabilities />
        <button type="submit" className="dk-button">
          Create Discount
        </button>
      </StyledIncentiveForm>,
    );

    expect(screen.getByText("Discount Type")).toBeTruthy();
    expect(screen.getByText("Applies To")).toBeTruthy();
    expect(screen.getByText("Conditions")).toBeTruthy();
    expect(screen.getByText("Usage Limits")).toBeTruthy();
    expect(screen.getByText("Schedule")).toBeTruthy();
    expect(screen.getByText("Discount Code")).toBeTruthy();
    expect(screen.getByText("Purchase Type")).toBeTruthy();
    expect(screen.getByText("Create Discount")).toBeTruthy();
  });
});
