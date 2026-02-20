/**
 * @discountkit/react
 *
 * Headless React hooks and compound components for DiscountKit.
 */
export const VERSION = "0.0.1";

// Hooks
export { useIncentive } from "./use-incentive.js";
export type { FieldError, UseIncentiveReturn } from "./use-incentive.js";

export { useDiscountAdapter } from "./use-discount-adapter.js";
export type {
  OperationState,
  UseDiscountAdapterReturn,
} from "./use-discount-adapter.js";

export { useProductSearch } from "./use-product-search.js";
export type {
  SearchResult,
  SearchFunction,
  UseProductSearchOptions,
  UseProductSearchReturn,
} from "./use-product-search.js";

export { useCapabilityCheck } from "./use-capability-check.js";
export type { UseCapabilityCheckReturn } from "./use-capability-check.js";

export { useCodeGenerator } from "./use-code-generator.js";
export type {
  CodeGeneratorOptions,
  UseCodeGeneratorReturn,
} from "./use-code-generator.js";

// Compound components
export { Slot, IncentiveForm, useIncentiveFormContext } from "./components/index.js";
export type {
  SlotProps,
  IncentiveFormProps,
  IncentiveFormContextValue,
  IncentiveFormComponent,
  IncentiveFormValueProps,
  IncentiveFormScopeProps,
  IncentiveFormConditionsProps,
  IncentiveFormLimitsProps,
  IncentiveFormScheduleProps,
  IncentiveFormCodeProps,
  IncentiveFormSubscriptionProps,
  IncentiveFormCapabilitiesProps,
} from "./components/index.js";
