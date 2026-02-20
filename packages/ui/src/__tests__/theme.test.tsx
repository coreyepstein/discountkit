import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import * as React from "react";
import { ThemeProvider, useTheme } from "../theme.js";

afterEach(() => {
  cleanup();
});

/**
 * Helper component that renders the current theme and provides a setter button.
 */
function ThemeDisplay() {
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="current-theme">{theme}</span>
      <button onClick={() => setTheme("dark")}>Set Dark</button>
      <button onClick={() => setTheme("light")}>Set Light</button>
      <button onClick={() => setTheme("system")}>Set System</button>
    </div>
  );
}

describe("ThemeProvider", () => {
  it("defaults to system theme", () => {
    render(
      <ThemeProvider>
        <ThemeDisplay />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("current-theme").textContent).toBe("system");
  });

  it("accepts a defaultTheme prop", () => {
    render(
      <ThemeProvider defaultTheme="dark">
        <ThemeDisplay />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("current-theme").textContent).toBe("dark");
  });

  it("sets data-dk-theme attribute on wrapper", () => {
    const { container } = render(
      <ThemeProvider defaultTheme="light">
        <ThemeDisplay />
      </ThemeProvider>,
    );

    const wrapper = container.querySelector("[data-dk-theme]");
    expect(wrapper).toBeTruthy();
    expect(wrapper?.getAttribute("data-dk-theme")).toBe("light");
  });

  it("allows changing the theme via setTheme", () => {
    const { container } = render(
      <ThemeProvider defaultTheme="light">
        <ThemeDisplay />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("current-theme").textContent).toBe("light");

    act(() => {
      fireEvent.click(screen.getByText("Set Dark"));
    });

    expect(screen.getByTestId("current-theme").textContent).toBe("dark");
    const wrapper = container.querySelector("[data-dk-theme]");
    expect(wrapper?.getAttribute("data-dk-theme")).toBe("dark");
  });

  it("renders children", () => {
    render(
      <ThemeProvider>
        <span data-testid="child">Hello</span>
      </ThemeProvider>,
    );

    expect(screen.getByTestId("child").textContent).toBe("Hello");
  });
});

describe("useTheme", () => {
  it("throws when used outside ThemeProvider", () => {
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    expect(() => {
      render(<ThemeDisplay />);
    }).toThrow("useTheme must be used within a <ThemeProvider>");

    consoleSpy.mockRestore();
  });
});
