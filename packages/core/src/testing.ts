import type { Incentive } from "./schemas/incentive.js";
import type {
  PlatformAdapter,
  PlatformResult,
  ListFilters,
  ValidationResult,
} from "./adapter.js";
import { PlatformError } from "./errors.js";

/**
 * A mock platform discount object used by {@link createMockAdapter}.
 *
 * Wraps an {@link Incentive} with a platform-specific ID and timestamp,
 * simulating what a real platform API would return.
 */
export interface MockPlatformDiscount {
  /** The mock platform's internal ID. */
  mockId: string;
  /** Timestamp when the mock discount was "created". */
  createdAt: Date;
  /** The raw incentive data stored on the "platform". */
  data: Incentive;
}

/**
 * Options for configuring the mock adapter.
 */
export interface MockAdapterOptions {
  /** Platform name to use. Defaults to "mock". */
  platform?: string;
  /** If true, all CRUD operations return errors. */
  failAll?: boolean;
  /** Custom validation result to return from validateCapabilities. */
  validationResult?: ValidationResult;
}

let mockCounter = 0;

/**
 * Creates a mock {@link PlatformAdapter} for testing.
 *
 * The mock adapter stores discounts in an in-memory Map, enabling
 * full CRUD testing without any platform API calls. It performs a
 * lossless round-trip: `toNormalized(fromNormalized(incentive))` returns
 * the original incentive (minus extensions, which are platform-scoped).
 *
 * @param options - Configuration for the mock adapter.
 * @returns A mock adapter with an in-memory store and a `store` property for inspection.
 *
 * @example
 * ```ts
 * const adapter = createMockAdapter();
 * const result = await adapter.create(createIncentive({ title: "Test" }));
 * assert(result.success);
 * ```
 */
export function createMockAdapter(
  options: MockAdapterOptions = {},
): PlatformAdapter<MockPlatformDiscount> & {
  /** Direct access to the in-memory store for test assertions. */
  store: Map<string, MockPlatformDiscount>;
} {
  const platform = options.platform ?? "mock";
  const store = new Map<string, MockPlatformDiscount>();

  function generateMockId(): string {
    mockCounter++;
    return `mock_${mockCounter.toString(36)}`;
  }

  function makeError(operation: string): PlatformResult<never> {
    return {
      success: false,
      error: new PlatformError(
        `Mock ${operation} failed`,
        platform,
        500,
      ),
    };
  }

  const adapter: PlatformAdapter<MockPlatformDiscount> & {
    store: Map<string, MockPlatformDiscount>;
  } = {
    platform,
    store,

    async create(
      incentive: Incentive,
    ): Promise<PlatformResult<MockPlatformDiscount>> {
      if (options.failAll) return makeError("create");

      const mockId = generateMockId();
      const discount: MockPlatformDiscount = {
        mockId,
        createdAt: new Date(),
        data: {
          ...incentive,
          platformId: mockId,
          platform,
        },
      };
      store.set(mockId, discount);
      return { success: true, data: discount };
    },

    async read(
      id: string,
    ): Promise<PlatformResult<MockPlatformDiscount>> {
      if (options.failAll) return makeError("read");

      const discount = store.get(id);
      if (!discount) {
        return {
          success: false,
          error: new PlatformError(
            `Discount ${id} not found`,
            platform,
            404,
          ),
        };
      }
      return { success: true, data: discount };
    },

    async update(
      id: string,
      incentive: Incentive,
    ): Promise<PlatformResult<MockPlatformDiscount>> {
      if (options.failAll) return makeError("update");

      const existing = store.get(id);
      if (!existing) {
        return {
          success: false,
          error: new PlatformError(
            `Discount ${id} not found`,
            platform,
            404,
          ),
        };
      }
      const updated: MockPlatformDiscount = {
        ...existing,
        data: {
          ...incentive,
          platformId: id,
          platform,
        },
      };
      store.set(id, updated);
      return { success: true, data: updated };
    },

    async delete(id: string): Promise<PlatformResult<boolean>> {
      if (options.failAll) return makeError("delete");

      if (!store.has(id)) {
        return {
          success: false,
          error: new PlatformError(
            `Discount ${id} not found`,
            platform,
            404,
          ),
        };
      }
      store.delete(id);
      return { success: true, data: true };
    },

    async list(
      filters?: ListFilters,
    ): Promise<PlatformResult<MockPlatformDiscount[]>> {
      if (options.failAll) return makeError("list");

      let results = Array.from(store.values());

      if (filters?.status) {
        results = results.filter((d) => d.data.status === filters.status);
      }
      if (filters?.createdAfter) {
        const after = filters.createdAfter;
        results = results.filter((d) => d.createdAt >= after);
      }
      if (filters?.createdBefore) {
        const before = filters.createdBefore;
        results = results.filter((d) => d.createdAt <= before);
      }
      if (filters?.limit !== undefined) {
        results = results.slice(0, filters.limit);
      }

      return { success: true, data: results };
    },

    toNormalized(platformDiscount: MockPlatformDiscount): Incentive {
      return { ...platformDiscount.data };
    },

    fromNormalized(incentive: Incentive): MockPlatformDiscount {
      return {
        mockId: incentive.platformId ?? generateMockId(),
        createdAt: new Date(),
        data: { ...incentive },
      };
    },

    validateCapabilities(incentive: Incentive): ValidationResult {
      if (options.validationResult) {
        return options.validationResult;
      }
      // Mock adapter supports everything — no warnings or errors.
      // Suppress unused parameter lint by referencing incentive.
      void incentive;
      return { valid: true, warnings: [], errors: [] };
    },
  };

  return adapter;
}

/**
 * Asserts that an incentive survives a round-trip through a platform adapter
 * without data loss.
 *
 * The round-trip is: `incentive -> fromNormalized -> toNormalized -> compare`.
 * The `extensions` field is excluded from comparison since it is platform-scoped
 * and expected to change during normalization.
 *
 * @param adapter - The platform adapter to test.
 * @param incentive - The incentive to round-trip.
 * @param assertEquals - Deep equality assertion function (e.g., `expect(a).toEqual(b)`).
 *
 * @throws Assertion error if the round-trip produces different data.
 *
 * @example
 * ```ts
 * import { expect } from "vitest";
 * import { createMockAdapter, assertIncentiveRoundTrip, createIncentive } from "@discountkit/core";
 *
 * const adapter = createMockAdapter();
 * const incentive = createIncentive({ title: "Test" });
 * assertIncentiveRoundTrip(adapter, incentive, (a, b) => expect(a).toEqual(b));
 * ```
 */
export function assertIncentiveRoundTrip<T>(
  adapter: PlatformAdapter<T>,
  incentive: Incentive,
  assertEquals: (actual: unknown, expected: unknown) => void,
): void {
  const platformFormat = adapter.fromNormalized(incentive);
  const roundTripped = adapter.toNormalized(platformFormat);

  // Strip extensions from both for comparison — extensions are platform-scoped
  // and expected to differ after round-trip.
  const { extensions: _origExt, ...originalWithoutExtensions } = incentive;
  const { extensions: _rtExt, ...roundTrippedWithoutExtensions } =
    roundTripped;

  assertEquals(roundTrippedWithoutExtensions, originalWithoutExtensions);
}
