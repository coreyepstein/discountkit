import { useState, useCallback, useMemo } from "react";
import type { Incentive } from "@discountkit/core";
import { createIncentive, IncentiveSchema } from "@discountkit/core";

/**
 * Field-level validation error for incentive form state.
 */
export interface FieldError {
  /** Dot-notation path to the invalid field. */
  field: string;
  /** Human-readable error message. */
  message: string;
}

/**
 * Return type of {@link useIncentive}.
 */
export interface UseIncentiveReturn {
  /** Current incentive form state. */
  incentive: Incentive;
  /** Update a single field using dot-notation path or a top-level key. */
  setField: <K extends keyof Incentive>(
    field: K,
    value: Incentive[K],
  ) => void;
  /** Replace the entire incentive state. */
  setIncentive: (incentive: Incentive) => void;
  /** Reset the form to its initial state. */
  reset: () => void;
  /** Validate the current incentive against the Zod schema. */
  validate: () => boolean;
  /** Current validation errors (empty if valid or not yet validated). */
  errors: FieldError[];
  /** Whether the incentive has been modified from its initial state. */
  isDirty: boolean;
}

/**
 * Headless hook for managing incentive form state.
 *
 * Provides form state management, field-level updates, validation via Zod schema,
 * and dirty tracking. Works with any UI framework — zero UI dependencies.
 *
 * @param initial - Optional partial incentive to populate defaults.
 * @returns Form state, setters, validation, and dirty tracking.
 *
 * @example
 * ```tsx
 * const { incentive, setField, validate, errors } = useIncentive({
 *   title: "Summer Sale",
 *   value: { type: "percentage", percentage: 0.25 },
 * });
 *
 * setField("title", "Winter Sale");
 * const isValid = validate();
 * ```
 */
export function useIncentive(
  initial?: Partial<Incentive>,
): UseIncentiveReturn {
  const initialIncentive = useMemo(
    () => createIncentive(initial),
    [],
  );
  const [incentive, setIncentiveState] = useState<Incentive>(initialIncentive);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const setField = useCallback(
    <K extends keyof Incentive>(field: K, value: Incentive[K]) => {
      setIncentiveState((prev) => ({ ...prev, [field]: value }));
      setIsDirty(true);
    },
    [],
  );

  const setIncentive = useCallback((newIncentive: Incentive) => {
    setIncentiveState(newIncentive);
    setIsDirty(true);
  }, []);

  const reset = useCallback(() => {
    setIncentiveState(initialIncentive);
    setErrors([]);
    setIsDirty(false);
  }, [initialIncentive]);

  const validate = useCallback((): boolean => {
    const result = IncentiveSchema.safeParse(incentive);
    if (result.success) {
      setErrors([]);
      return true;
    }

    const fieldErrors: FieldError[] = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    setErrors(fieldErrors);
    return false;
  }, [incentive]);

  return {
    incentive,
    setField,
    setIncentive,
    reset,
    validate,
    errors,
    isDirty,
  };
}
