/**
 * @discountkit/core
 *
 * Universal discount types, schemas, and adapter interface.
 */
export const VERSION = "0.0.1";

// Schemas & Types
export {
  // Value
  ValueSchema,
  PercentageValueSchema,
  FixedAmountValueSchema,
  FreeShippingValueSchema,
  BxgyValueSchema,
  BxgyCustomerBuysSchema,
  BxgyCustomerGetsSchema,
  // Scope
  ScopeSchema,
  AllScopeSchema,
  ProductsScopeSchema,
  CollectionsScopeSchema,
  VariantsScopeSchema,
  // Condition
  ConditionSchema,
  MinimumSubtotalConditionSchema,
  MinimumQuantityConditionSchema,
  CustomerEligibilityConditionSchema,
  CountryRestrictionConditionSchema,
  // Limit
  LimitSchema,
  CombinesWithSchema,
  // Schedule
  ScheduleSchema,
  // Code
  CodeSchema,
  // Subscription
  SubscriptionSchema,
  // Incentive
  IncentiveSchema,
  IncentiveStatusSchema,
} from "./schemas/index.js";

export type {
  // Value
  Value,
  PercentageValue,
  FixedAmountValue,
  FreeShippingValue,
  BxgyValue,
  // Scope
  Scope,
  AllScope,
  ProductsScope,
  CollectionsScope,
  VariantsScope,
  // Condition
  Condition,
  MinimumSubtotalCondition,
  MinimumQuantityCondition,
  CustomerEligibilityCondition,
  CountryRestrictionCondition,
  // Limit
  Limit,
  CombinesWith,
  // Schedule
  Schedule,
  // Code
  Code,
  // Subscription
  Subscription,
  // Incentive
  Incentive,
  IncentiveStatus,
} from "./schemas/index.js";

// Factory
export { createIncentive } from "./factory.js";

// Errors
export {
  DiscountKitError,
  PlatformError,
  ValidationError,
  UnsupportedFeatureError,
} from "./errors.js";

// Adapter interface & types
export type {
  PlatformAdapter,
  PlatformResult,
  ListFilters,
  ValidationResult,
  Warning,
  ValidationIssue,
} from "./adapter.js";

// Test utilities
export { createMockAdapter, assertIncentiveRoundTrip } from "./testing.js";
export type {
  MockPlatformDiscount,
  MockAdapterOptions,
} from "./testing.js";
