import { useMemo } from "react";
import type {
  Incentive,
  PlatformAdapter,
  ValidationResult,
  Warning,
  ValidationIssue,
} from "@discountkit/core";

/**
 * Return type of {@link useCapabilityCheck}.
 */
export interface UseCapabilityCheckReturn {
  /** Whether the incentive is fully supported on the platform. */
  valid: boolean;
  /** Features that will be silently dropped (lossy but non-blocking). */
  warnings: Warning[];
  /** Features that cannot be represented (blocking). */
  errors: ValidationIssue[];
  /** Total number of issues (warnings + errors). */
  issueCount: number;
}

/**
 * Headless hook for real-time platform capability validation.
 *
 * Validates the current incentive against a platform adapter's capabilities
 * and returns warnings (lossy features) and errors (unsupported features).
 * Re-computes whenever the incentive changes.
 *
 * @typeParam T - The platform's native discount type.
 * @param adapter - A platform adapter instance.
 * @param incentive - The incentive to validate.
 * @returns Validation results with warnings, errors, and issue count.
 *
 * @example
 * ```tsx
 * const { valid, warnings, errors } = useCapabilityCheck(adapter, incentive);
 *
 * {!valid && <div>This discount cannot be created on {adapter.platform}.</div>}
 * {warnings.map(w => <div key={w.feature}>Warning: {w.message}</div>)}
 * {errors.map(e => <div key={e.feature}>Error: {e.message}</div>)}
 * ```
 */
export function useCapabilityCheck<T>(
  adapter: PlatformAdapter<T>,
  incentive: Incentive,
): UseCapabilityCheckReturn {
  const result: ValidationResult = useMemo(
    () => adapter.validateCapabilities(incentive),
    [adapter, incentive],
  );

  return useMemo(
    () => ({
      valid: result.valid,
      warnings: result.warnings,
      errors: result.errors,
      issueCount: result.warnings.length + result.errors.length,
    }),
    [result],
  );
}
