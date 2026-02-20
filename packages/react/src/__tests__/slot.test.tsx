/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import * as React from "react";
import { Slot } from "../components/slot.js";

afterEach(() => {
  cleanup();
});

describe("Slot", () => {
  it("renders nothing when no children provided", () => {
    const { container } = render(<Slot />);
    expect(container.innerHTML).toBe("");
  });

  it("passes slot props to child element", () => {
    render(
      <Slot data-testid="slot" role="button" aria-label="test">
        <div>child</div>
      </Slot>,
    );
    const el = screen.getByTestId("slot");
    expect(el.tagName).toBe("DIV");
    expect(el.getAttribute("role")).toBe("button");
    expect(el.getAttribute("aria-label")).toBe("test");
  });

  it("merges className from slot and child", () => {
    render(
      <Slot className="slot-cls">
        <div data-testid="el" className="child-cls">
          content
        </div>
      </Slot>,
    );
    const el = screen.getByTestId("el");
    expect(el.className).toContain("slot-cls");
    expect(el.className).toContain("child-cls");
  });

  it("merges style from slot and child", () => {
    render(
      <Slot style={{ color: "red" }}>
        <div data-testid="el" style={{ backgroundColor: "blue" }}>
          content
        </div>
      </Slot>,
    );
    const el = screen.getByTestId("el");
    expect(el.style.color).toBe("red");
    expect(el.style.backgroundColor).toBe("blue");
  });

  it("composes event handlers from slot and child", () => {
    const slotClick = vi.fn();
    const childClick = vi.fn();
    render(
      <Slot onClick={slotClick}>
        <button data-testid="btn" onClick={childClick}>
          click
        </button>
      </Slot>,
    );
    fireEvent.click(screen.getByTestId("btn"));
    expect(slotClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
  });

  it("preserves child data attributes while adding slot attributes", () => {
    render(
      <Slot data-dk-value="" data-dk-value-type="percentage">
        <div data-testid="el" data-custom="mine">
          content
        </div>
      </Slot>,
    );
    const el = screen.getByTestId("el");
    expect(el.getAttribute("data-dk-value")).toBe("");
    expect(el.getAttribute("data-dk-value-type")).toBe("percentage");
    expect(el.getAttribute("data-custom")).toBe("mine");
  });

  it("forwards ref to child element", () => {
    const ref = React.createRef<HTMLElement>();
    render(
      <Slot ref={ref}>
        <div data-testid="el">content</div>
      </Slot>,
    );
    expect(ref.current).toBeTruthy();
    expect(ref.current!.getAttribute("data-testid")).toBe("el");
  });
});
