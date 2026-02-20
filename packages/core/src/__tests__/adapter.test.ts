import { describe, it, expect } from "vitest";
import { createIncentive } from "../factory.js";
import {
  createMockAdapter,
  assertIncentiveRoundTrip,
} from "../testing.js";
import type { Incentive } from "../schemas/incentive.js";
import { PlatformError } from "../errors.js";

describe("createMockAdapter", () => {
  describe("CRUD operations", () => {
    it("creates a discount and assigns a mock ID", async () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({ title: "Test Create" });
      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.mockId).toBeDefined();
        expect(result.data.data.title).toBe("Test Create");
        expect(result.data.data.platformId).toBe(result.data.mockId);
        expect(result.data.data.platform).toBe("mock");
      }
    });

    it("stores created discount in internal store", async () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({ title: "Stored" });
      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(adapter.store.size).toBe(1);
        expect(adapter.store.has(result.data.mockId)).toBe(true);
      }
    });

    it("reads a created discount by ID", async () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({ title: "Readable" });
      const created = await adapter.create(incentive);
      expect(created.success).toBe(true);
      if (!created.success) return;

      const read = await adapter.read(created.data.mockId);
      expect(read.success).toBe(true);
      if (read.success) {
        expect(read.data.data.title).toBe("Readable");
      }
    });

    it("returns error when reading non-existent ID", async () => {
      const adapter = createMockAdapter();
      const result = await adapter.read("nonexistent");

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(PlatformError);
        expect((result.error as PlatformError).statusCode).toBe(404);
      }
    });

    it("updates an existing discount", async () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({ title: "Original" });
      const created = await adapter.create(incentive);
      expect(created.success).toBe(true);
      if (!created.success) return;

      const updated = await adapter.update(
        created.data.mockId,
        createIncentive({ title: "Updated" }),
      );
      expect(updated.success).toBe(true);
      if (updated.success) {
        expect(updated.data.data.title).toBe("Updated");
        expect(updated.data.data.platformId).toBe(created.data.mockId);
      }
    });

    it("returns error when updating non-existent ID", async () => {
      const adapter = createMockAdapter();
      const result = await adapter.update(
        "nonexistent",
        createIncentive(),
      );

      expect(result.success).toBe(false);
      if (!result.success) {
        expect((result.error as PlatformError).statusCode).toBe(404);
      }
    });

    it("deletes an existing discount", async () => {
      const adapter = createMockAdapter();
      const created = await adapter.create(createIncentive());
      expect(created.success).toBe(true);
      if (!created.success) return;

      const deleted = await adapter.delete(created.data.mockId);
      expect(deleted.success).toBe(true);
      if (deleted.success) {
        expect(deleted.data).toBe(true);
      }
      expect(adapter.store.size).toBe(0);
    });

    it("returns error when deleting non-existent ID", async () => {
      const adapter = createMockAdapter();
      const result = await adapter.delete("nonexistent");

      expect(result.success).toBe(false);
      if (!result.success) {
        expect((result.error as PlatformError).statusCode).toBe(404);
      }
    });

    it("lists all discounts", async () => {
      const adapter = createMockAdapter();
      await adapter.create(createIncentive({ title: "A" }));
      await adapter.create(createIncentive({ title: "B" }));

      const result = await adapter.list();
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
      }
    });

    it("lists with status filter", async () => {
      const adapter = createMockAdapter();
      await adapter.create(createIncentive({ status: "active" }));
      await adapter.create(createIncentive({ status: "draft" }));
      await adapter.create(createIncentive({ status: "active" }));

      const result = await adapter.list({ status: "active" });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
      }
    });

    it("lists with limit filter", async () => {
      const adapter = createMockAdapter();
      await adapter.create(createIncentive({ title: "A" }));
      await adapter.create(createIncentive({ title: "B" }));
      await adapter.create(createIncentive({ title: "C" }));

      const result = await adapter.list({ limit: 2 });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
      }
    });

    it("lists empty store", async () => {
      const adapter = createMockAdapter();
      const result = await adapter.list();
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(0);
      }
    });
  });

  describe("normalization", () => {
    it("toNormalized returns the incentive data", () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({ title: "Normalize Me" });
      const platformDiscount = adapter.fromNormalized(incentive);
      const normalized = adapter.toNormalized(platformDiscount);

      expect(normalized.title).toBe("Normalize Me");
    });

    it("fromNormalized wraps incentive in MockPlatformDiscount", () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({ title: "Wrap Me" });
      const platformDiscount = adapter.fromNormalized(incentive);

      expect(platformDiscount.mockId).toBeDefined();
      expect(platformDiscount.createdAt).toBeInstanceOf(Date);
      expect(platformDiscount.data.title).toBe("Wrap Me");
    });

    it("round-trip preserves all non-extension fields", () => {
      const adapter = createMockAdapter();
      const incentive = createIncentive({
        title: "Round Trip",
        status: "active",
        value: { type: "percentage", percentage: 0.25 },
        scope: { type: "products", ids: ["p1", "p2"] },
        conditions: [
          { type: "minimum_subtotal", amount: 50, currency: "USD" },
        ],
        limit: {
          totalUses: 100,
          usesPerCustomer: 1,
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: false,
            shippingDiscounts: true,
          },
        },
        schedule: {
          startsAt: new Date("2026-01-01"),
          endsAt: new Date("2026-12-31"),
          timezone: "America/New_York",
        },
        code: { type: "static", code: "SAVE25" },
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
          recurringCycleLimit: 3,
        },
      });

      const platform = adapter.fromNormalized(incentive);
      const roundTripped = adapter.toNormalized(platform);

      // Compare without extensions
      const { extensions: _a, ...original } = incentive;
      const { extensions: _b, ...result } = roundTripped;
      expect(result).toEqual(original);
    });
  });

  describe("validateCapabilities", () => {
    it("returns valid by default", () => {
      const adapter = createMockAdapter();
      const result = adapter.validateCapabilities(createIncentive());

      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("returns custom validation result when configured", () => {
      const adapter = createMockAdapter({
        validationResult: {
          valid: false,
          warnings: [
            {
              feature: "code.dynamic",
              message: "Dynamic codes not supported",
            },
          ],
          errors: [
            {
              feature: "value.bxgy",
              message: "BXGY not supported",
            },
          ],
        },
      });

      const result = adapter.validateCapabilities(createIncentive());
      expect(result.valid).toBe(false);
      expect(result.warnings).toHaveLength(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]?.feature).toBe("value.bxgy");
    });
  });

  describe("options", () => {
    it("uses custom platform name", () => {
      const adapter = createMockAdapter({ platform: "test-platform" });
      expect(adapter.platform).toBe("test-platform");
    });

    it("failAll makes all operations return errors", async () => {
      const adapter = createMockAdapter({ failAll: true });
      const incentive = createIncentive();

      const createResult = await adapter.create(incentive);
      expect(createResult.success).toBe(false);

      const readResult = await adapter.read("any");
      expect(readResult.success).toBe(false);

      const updateResult = await adapter.update("any", incentive);
      expect(updateResult.success).toBe(false);

      const deleteResult = await adapter.delete("any");
      expect(deleteResult.success).toBe(false);

      const listResult = await adapter.list();
      expect(listResult.success).toBe(false);
    });

    it("failAll errors are PlatformErrors with status 500", async () => {
      const adapter = createMockAdapter({ failAll: true });
      const result = await adapter.create(createIncentive());

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(PlatformError);
        expect((result.error as PlatformError).statusCode).toBe(500);
      }
    });
  });
});

describe("assertIncentiveRoundTrip", () => {
  it("passes for mock adapter with percentage value", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({
      value: { type: "percentage", percentage: 0.25 },
    });

    assertIncentiveRoundTrip(adapter, incentive, (actual, expected) => {
      expect(actual).toEqual(expected);
    });
  });

  it("passes for mock adapter with fixed_amount value", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({
      value: { type: "fixed_amount", amount: 10, currency: "USD" },
    });

    assertIncentiveRoundTrip(adapter, incentive, (actual, expected) => {
      expect(actual).toEqual(expected);
    });
  });

  it("passes for mock adapter with free_shipping value", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({
      value: { type: "free_shipping" },
    });

    assertIncentiveRoundTrip(adapter, incentive, (actual, expected) => {
      expect(actual).toEqual(expected);
    });
  });

  it("passes for mock adapter with bxgy value", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({
      value: {
        type: "bxgy",
        customerBuys: { quantity: 2, items: ["p1"] },
        customerGets: {
          quantity: 1,
          items: ["p2"],
          discountValue: { type: "percentage", percentage: 1.0 },
        },
      },
    });

    assertIncentiveRoundTrip(adapter, incentive, (actual, expected) => {
      expect(actual).toEqual(expected);
    });
  });

  it("passes for fully populated incentive", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({
      title: "Full Round Trip",
      status: "active",
      value: {
        type: "fixed_amount",
        amount: 20,
        currency: "EUR",
        appliesOnEachItem: true,
      },
      scope: {
        type: "collections",
        ids: ["col_1", "col_2"],
        excluded: ["col_3"],
      },
      conditions: [
        { type: "minimum_subtotal", amount: 100, currency: "EUR" },
        { type: "minimum_quantity", quantity: 3 },
        {
          type: "customer_eligibility",
          eligibility: "segments",
          ids: ["vip"],
        },
        {
          type: "country_restriction",
          mode: "include",
          countries: ["US", "CA"],
        },
      ],
      limit: {
        totalUses: 500,
        usesPerCustomer: 2,
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: true,
          shippingDiscounts: false,
        },
      },
      schedule: {
        startsAt: new Date("2026-01-01"),
        endsAt: new Date("2026-12-31"),
        timezone: "UTC",
      },
      code: { type: "dynamic", prefix: "HOLIDAY-" },
      subscription: {
        appliesOnOneTimePurchase: false,
        appliesOnSubscription: true,
        recurringCycleLimit: 6,
      },
      platform: "test",
      platformId: "test_123",
    });

    assertIncentiveRoundTrip(adapter, incentive, (actual, expected) => {
      expect(actual).toEqual(expected);
    });
  });

  it("ignores extensions field during comparison", () => {
    const adapter = createMockAdapter();
    const incentive = createIncentive({
      extensions: { shopify: { customField: "value" } },
    });

    // This should NOT throw even though extensions may differ
    assertIncentiveRoundTrip(adapter, incentive, (actual, expected) => {
      expect(actual).toEqual(expected);
    });
  });

  it("fails when round-trip produces different data", () => {
    // Create a deliberately broken adapter that changes title during round-trip
    const brokenAdapter = {
      ...createMockAdapter(),
      toNormalized(
        platformDiscount: ReturnType<
          ReturnType<typeof createMockAdapter>["fromNormalized"]
        >,
      ): Incentive {
        return { ...platformDiscount.data, title: "CORRUPTED" };
      },
    };

    const incentive = createIncentive({ title: "Original" });

    expect(() => {
      assertIncentiveRoundTrip(
        brokenAdapter,
        incentive,
        (actual, expected) => {
          expect(actual).toEqual(expected);
        },
      );
    }).toThrow();
  });
});
