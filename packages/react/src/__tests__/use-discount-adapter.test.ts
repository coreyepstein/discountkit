import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createMockAdapter, createIncentive } from "@discountkit/core";
import { useDiscountAdapter } from "../use-discount-adapter.js";

describe("useDiscountAdapter", () => {
  it("initializes with idle states", () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    expect(result.current.createState).toEqual({
      data: null,
      loading: false,
      error: null,
    });
    expect(result.current.readState).toEqual({
      data: null,
      loading: false,
      error: null,
    });
    expect(result.current.listState).toEqual({
      data: null,
      loading: false,
      error: null,
    });
  });

  it("create sets loading then resolves with data", async () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    const incentive = createIncentive({ title: "Test" });

    await act(async () => {
      const res = await result.current.create(incentive);
      expect(res.success).toBe(true);
    });

    expect(result.current.createState.loading).toBe(false);
    expect(result.current.createState.data).not.toBeNull();
    expect(result.current.createState.error).toBeNull();
  });

  it("read retrieves a previously created discount", async () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    const incentive = createIncentive({ title: "Read Test" });
    let createdId = "";

    await act(async () => {
      const res = await result.current.create(incentive);
      if (res.success) {
        createdId = res.data.mockId;
      }
    });

    await act(async () => {
      const res = await result.current.read(createdId);
      expect(res.success).toBe(true);
    });

    expect(result.current.readState.data).not.toBeNull();
    expect(result.current.readState.data!.data.title).toBe("Read Test");
  });

  it("update modifies an existing discount", async () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    const incentive = createIncentive({ title: "Before" });
    let createdId = "";

    await act(async () => {
      const res = await result.current.create(incentive);
      if (res.success) createdId = res.data.mockId;
    });

    const updated = createIncentive({ title: "After" });
    await act(async () => {
      const res = await result.current.update(createdId, updated);
      expect(res.success).toBe(true);
    });

    expect(result.current.updateState.data!.data.title).toBe("After");
  });

  it("remove deletes a discount", async () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    const incentive = createIncentive({ title: "Delete Me" });
    let createdId = "";

    await act(async () => {
      const res = await result.current.create(incentive);
      if (res.success) createdId = res.data.mockId;
    });

    await act(async () => {
      const res = await result.current.remove(createdId);
      expect(res.success).toBe(true);
    });

    expect(result.current.deleteState.data).toBe(true);
    expect(result.current.deleteState.error).toBeNull();
  });

  it("list returns all discounts", async () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    await act(async () => {
      await result.current.create(createIncentive({ title: "A" }));
      await result.current.create(createIncentive({ title: "B" }));
    });

    await act(async () => {
      const res = await result.current.list();
      expect(res.success).toBe(true);
    });

    expect(result.current.listState.data).toHaveLength(2);
  });

  it("handles adapter errors gracefully", async () => {
    const adapter = createMockAdapter({ failAll: true });
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    await act(async () => {
      const res = await result.current.create(
        createIncentive({ title: "Fail" }),
      );
      expect(res.success).toBe(false);
    });

    expect(result.current.createState.loading).toBe(false);
    expect(result.current.createState.data).toBeNull();
    expect(result.current.createState.error).not.toBeNull();
    expect(result.current.createState.error!.message).toContain(
      "Mock create failed",
    );
  });

  it("read returns error for non-existent discount", async () => {
    const adapter = createMockAdapter();
    const { result } = renderHook(() => useDiscountAdapter(adapter));

    await act(async () => {
      const res = await result.current.read("nonexistent");
      expect(res.success).toBe(false);
    });

    expect(result.current.readState.error).not.toBeNull();
  });
});
