import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useProductSearch } from "../use-product-search.js";
import type { SearchResult } from "../use-product-search.js";

describe("useProductSearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("initializes with empty state", () => {
    const searchFn = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() => useProductSearch(searchFn));

    expect(result.current.query).toBe("");
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("debounces search calls", async () => {
    const mockResults: SearchResult[] = [
      { id: "1", title: "Product A" },
      { id: "2", title: "Product B" },
    ];
    const searchFn = vi.fn().mockResolvedValue(mockResults);

    const { result } = renderHook(() =>
      useProductSearch(searchFn, { debounceMs: 200 }),
    );

    act(() => {
      result.current.setQuery("test");
    });

    // Should not have called search yet (debounce)
    expect(searchFn).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(true);

    // Advance timer past debounce
    await act(async () => {
      vi.advanceTimersByTime(200);
    });

    expect(searchFn).toHaveBeenCalledWith("test");
    expect(result.current.results).toEqual(mockResults);
    expect(result.current.loading).toBe(false);
  });

  it("does not search when query is below minQueryLength", async () => {
    const searchFn = vi.fn().mockResolvedValue([]);

    const { result } = renderHook(() =>
      useProductSearch(searchFn, { minQueryLength: 3 }),
    );

    act(() => {
      result.current.setQuery("ab");
    });

    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(searchFn).not.toHaveBeenCalled();
    expect(result.current.results).toEqual([]);
  });

  it("searches when query meets minQueryLength", async () => {
    const searchFn = vi
      .fn()
      .mockResolvedValue([{ id: "1", title: "Result" }]);

    const { result } = renderHook(() =>
      useProductSearch(searchFn, { minQueryLength: 3, debounceMs: 100 }),
    );

    act(() => {
      result.current.setQuery("abc");
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    expect(searchFn).toHaveBeenCalledWith("abc");
    expect(result.current.results).toHaveLength(1);
  });

  it("handles search errors", async () => {
    const searchFn = vi
      .fn()
      .mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() =>
      useProductSearch(searchFn, { debounceMs: 100 }),
    );

    act(() => {
      result.current.setQuery("test");
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    expect(result.current.error).not.toBeNull();
    expect(result.current.error!.message).toBe("Network error");
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it("clear resets query and results", async () => {
    const searchFn = vi
      .fn()
      .mockResolvedValue([{ id: "1", title: "Result" }]);

    const { result } = renderHook(() =>
      useProductSearch(searchFn, { debounceMs: 100 }),
    );

    act(() => {
      result.current.setQuery("test");
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    expect(result.current.results).toHaveLength(1);

    act(() => {
      result.current.clear();
    });

    expect(result.current.query).toBe("");
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("cancels stale search results", async () => {
    let callCount = 0;
    const searchFn = vi.fn().mockImplementation(async (query: string) => {
      callCount++;
      const currentCall = callCount;
      return [{ id: String(currentCall), title: query }];
    });

    const { result } = renderHook(() =>
      useProductSearch(searchFn, { debounceMs: 100 }),
    );

    // Type fast — first query should be canceled
    act(() => {
      result.current.setQuery("a");
    });

    act(() => {
      result.current.setQuery("ab");
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    // Only the last query should have been searched
    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(searchFn).toHaveBeenCalledWith("ab");
  });
});
