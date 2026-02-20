/**
 * Base error class for all DiscountKit errors.
 *
 * Provides a common `code` field for programmatic error handling
 * and preserves the original cause when wrapping platform-specific errors.
 */
export class DiscountKitError extends Error {
  /** Machine-readable error code for programmatic handling. */
  readonly code: string;

  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "DiscountKitError";
    this.code = code;
  }
}

/**
 * Error thrown when a platform API call fails.
 *
 * Wraps HTTP errors, authentication failures, rate limits, and other
 * platform-specific runtime errors.
 *
 * @remarks
 * Use `cause` to preserve the original platform error for debugging.
 *
 * @example
 * ```ts
 * throw new PlatformError("Shopify API returned 429", "shopify", 429);
 * ```
 */
export class PlatformError extends DiscountKitError {
  /** The platform that returned the error (e.g., "shopify", "bigcommerce"). */
  readonly platform: string;

  /** HTTP status code from the platform API, if applicable. */
  readonly statusCode?: number;

  constructor(
    message: string,
    platform: string,
    statusCode?: number,
    options?: ErrorOptions,
  ) {
    super(message, "PLATFORM_ERROR", options);
    this.name = "PlatformError";
    this.platform = platform;
    this.statusCode = statusCode;
  }
}

/**
 * Error thrown when incentive data fails validation.
 *
 * Contains structured field-level errors for form display.
 *
 * @example
 * ```ts
 * throw new ValidationError("Invalid incentive data", [
 *   { field: "value.percentage", message: "Must be between 0 and 1" },
 * ]);
 * ```
 */
export class ValidationError extends DiscountKitError {
  /** Field-level validation errors. */
  readonly fieldErrors: ReadonlyArray<{
    /** Dot-notation path to the invalid field (e.g., "value.percentage"). */
    field: string;
    /** Human-readable description of the validation failure. */
    message: string;
  }>;

  constructor(
    message: string,
    fieldErrors: ReadonlyArray<{ field: string; message: string }>,
    options?: ErrorOptions,
  ) {
    super(message, "VALIDATION_ERROR", options);
    this.name = "ValidationError";
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Error thrown when an incentive uses a feature not supported by the target platform.
 *
 * This is distinct from {@link ValidationError} — the data is valid in the universal model,
 * but the target platform cannot represent it.
 *
 * @example
 * ```ts
 * throw new UnsupportedFeatureError(
 *   "BigCommerce does not support BXGY discounts",
 *   "bigcommerce",
 *   "value.bxgy",
 * );
 * ```
 */
export class UnsupportedFeatureError extends DiscountKitError {
  /** The platform that lacks the feature. */
  readonly platform: string;

  /** The universal model feature path that is unsupported (e.g., "value.bxgy"). */
  readonly feature: string;

  constructor(
    message: string,
    platform: string,
    feature: string,
    options?: ErrorOptions,
  ) {
    super(message, "UNSUPPORTED_FEATURE", options);
    this.name = "UnsupportedFeatureError";
    this.platform = platform;
    this.feature = feature;
  }
}
