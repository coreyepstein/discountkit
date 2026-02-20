import { describe, it, expect } from "vitest";
import { ScheduleSchema } from "../schemas/schedule.js";

describe("ScheduleSchema", () => {
  it("accepts valid schedule with Date objects", () => {
    const now = new Date();
    const result = ScheduleSchema.safeParse({ startsAt: now });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.startsAt).toBeInstanceOf(Date);
    }
  });

  it("coerces ISO string to Date", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: "2026-03-01T00:00:00.000Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.startsAt).toBeInstanceOf(Date);
      expect(result.data.startsAt.toISOString()).toBe(
        "2026-03-01T00:00:00.000Z",
      );
    }
  });

  it("accepts with endsAt", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: "2026-03-01T00:00:00Z",
      endsAt: "2026-04-01T00:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.endsAt).toBeInstanceOf(Date);
    }
  });

  it("accepts without endsAt (no expiration)", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: new Date(),
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.endsAt).toBeUndefined();
    }
  });

  it("accepts with timezone", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: new Date(),
      timezone: "America/New_York",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.timezone).toBe("America/New_York");
    }
  });

  it("accepts without timezone (defaults to UTC)", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: new Date(),
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.timezone).toBeUndefined();
    }
  });

  it("accepts all fields together", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: "2026-01-01T00:00:00Z",
      endsAt: "2026-12-31T23:59:59Z",
      timezone: "Europe/London",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing startsAt", () => {
    const result = ScheduleSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("rejects invalid date string", () => {
    const result = ScheduleSchema.safeParse({
      startsAt: "not-a-date",
    });
    expect(result.success).toBe(false);
  });

  it("coerces numeric timestamp to Date", () => {
    const ts = Date.now();
    const result = ScheduleSchema.safeParse({ startsAt: ts });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.startsAt).toBeInstanceOf(Date);
    }
  });
});
