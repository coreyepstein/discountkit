import type { Incentive } from "./schemas/incentive.js";
import type { DiscountKitError } from "./errors.js";

/**
 * Result of a platform API operation.
 *
 * A discriminated union that forces callers to check `success` before
 * accessing `data` or `error`, eliminating unchecked error handling.
 *
 * @typeParam T - The data type on success.
 *
 * @example
 * ```ts
 * const result = await adapter.create(incentive);
 * if (result.success) {
 *   console.log(result.data);
 * } else {
 *   console.error(result.error.message);
 * }
 * ```
 */
export type PlatformResult<T> =
  | { success: true; data: T }
  | { success: false; error: DiscountKitError };

/**
 * Warning emitted during capability validation.
 *
 * Warnings indicate features that will be silently dropped during
 * normalization — the operation can proceed but data may be lost.
 */
export interface Warning {
  /** The universal model feature path (e.g., "code.dynamic"). */
  feature: string;
  /** Human-readable explanation of what will be lost. */
  message: string;
}

/**
 * Error emitted during capability validation.
 *
 * Errors indicate features that cannot be represented on the target
 * platform at all — the operation should be blocked.
 */
export interface ValidationIssue {
  /** The universal model feature path (e.g., "value.bxgy"). */
  feature: string;
  /** Human-readable explanation of why this feature is unsupported. */
  message: string;
}

/**
 * Result of validating an incentive against a platform's capabilities.
 *
 * - `warnings`: Features that will be silently dropped (lossy but non-blocking).
 * - `errors`: Features that cannot be represented (blocking).
 * - `valid`: `true` only when there are zero errors.
 *
 * @example
 * ```ts
 * const result = adapter.validateCapabilities(incentive);
 * if (!result.valid) {
 *   result.errors.forEach(e => console.error(e.message));
 * }
 * result.warnings.forEach(w => console.warn(w.message));
 * ```
 */
export interface ValidationResult {
  /** Whether the incentive can be fully represented on the platform. */
  valid: boolean;
  /** Features that will be silently dropped during normalization. */
  warnings: Warning[];
  /** Features that cannot be represented — blocks the operation. */
  errors: ValidationIssue[];
}

/**
 * Filters for listing discounts from a platform.
 *
 * All fields are optional — omitted fields apply no filter.
 */
export interface ListFilters {
  /** Filter by incentive status. */
  status?: string;
  /** Only return discounts created after this date. */
  createdAfter?: Date;
  /** Only return discounts created before this date. */
  createdBefore?: Date;
  /** Maximum number of results to return. */
  limit?: number;
  /** Cursor for pagination (platform-specific opaque string). */
  cursor?: string;
}

/**
 * Universal interface for platform discount adapters.
 *
 * Every platform adapter (Shopify, BigCommerce, WooCommerce, Magento)
 * implements this interface to provide CRUD operations and bidirectional
 * normalization between the platform's native format and the universal
 * {@link Incentive} model.
 *
 * @typeParam T - The platform's native discount type.
 *
 * @remarks
 * Adapters must preserve platform-specific fields in `extensions`
 * to ensure zero data loss during round-trip normalization.
 *
 * @example
 * ```ts
 * const adapter: PlatformAdapter<ShopifyDiscount> = new ShopifyAdapter(config);
 * const result = await adapter.create(incentive);
 * if (result.success) {
 *   const normalized = adapter.toNormalized(result.data);
 * }
 * ```
 */
export interface PlatformAdapter<T> {
  /** The platform identifier (e.g., "shopify", "bigcommerce"). */
  readonly platform: string;

  /**
   * Creates a discount on the platform from a universal incentive.
   *
   * Converts the incentive to the platform's native format via {@link fromNormalized},
   * then calls the platform API.
   *
   * @param incentive - The universal incentive to create.
   * @returns The created platform-native discount, or an error.
   */
  create(incentive: Incentive): Promise<PlatformResult<T>>;

  /**
   * Reads a single discount from the platform by its platform-specific ID.
   *
   * @param id - The platform-specific discount ID.
   * @returns The platform-native discount, or an error.
   */
  read(id: string): Promise<PlatformResult<T>>;

  /**
   * Updates an existing discount on the platform.
   *
   * @param id - The platform-specific discount ID.
   * @param incentive - The updated universal incentive.
   * @returns The updated platform-native discount, or an error.
   */
  update(id: string, incentive: Incentive): Promise<PlatformResult<T>>;

  /**
   * Deletes a discount from the platform.
   *
   * @param id - The platform-specific discount ID.
   * @returns `true` on success, or an error.
   */
  delete(id: string): Promise<PlatformResult<boolean>>;

  /**
   * Lists discounts from the platform, optionally filtered.
   *
   * @param filters - Optional filters to narrow results.
   * @returns An array of platform-native discounts, or an error.
   */
  list(filters?: ListFilters): Promise<PlatformResult<T[]>>;

  /**
   * Converts a platform-native discount to the universal {@link Incentive} model.
   *
   * Platform-specific fields that don't map to universal atoms are preserved
   * in `extensions.<platform>`.
   *
   * @param platformDiscount - The platform's native discount object.
   * @returns A normalized {@link Incentive}.
   */
  toNormalized(platformDiscount: T): Incentive;

  /**
   * Converts a universal {@link Incentive} to the platform's native format.
   *
   * @param incentive - The universal incentive to convert.
   * @returns The platform-native discount object.
   */
  fromNormalized(incentive: Incentive): T;

  /**
   * Validates whether the platform can represent all features of an incentive.
   *
   * Returns warnings for features that will be silently dropped and errors
   * for features that cannot be represented at all.
   *
   * @param incentive - The incentive to validate against platform capabilities.
   * @returns A {@link ValidationResult} with warnings and errors.
   */
  validateCapabilities(incentive: Incentive): ValidationResult;
}
