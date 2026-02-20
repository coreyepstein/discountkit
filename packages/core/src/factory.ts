import type { Incentive } from "./schemas/incentive.js";

let counter = 0;

/**
 * Generates a unique incentive ID.
 *
 * @returns A unique string ID prefixed with "dk_".
 */
function generateId(): string {
  counter++;
  return `dk_${Date.now().toString(36)}_${counter.toString(36)}`;
}

/**
 * Creates a new {@link Incentive} with sensible defaults.
 *
 * Provides default values for all required fields so callers only need to specify
 * the fields they want to customize. The resulting incentive is a draft with a
 * 10% percentage discount on all products, no conditions, no limits, starting now.
 *
 * @param overrides - Partial incentive fields to override defaults.
 * @returns A fully formed {@link Incentive} object.
 *
 * @example
 * ```ts
 * // Create a basic 25% off discount
 * const incentive = createIncentive({
 *   title: "Summer Sale",
 *   value: { type: "percentage", percentage: 0.25 },
 * });
 *
 * // Create a free shipping discount
 * const freeShip = createIncentive({
 *   title: "Free Shipping",
 *   value: { type: "free_shipping" },
 *   code: { type: "auto_apply" },
 * });
 * ```
 */
export function createIncentive(
  overrides: Partial<Incentive> = {},
): Incentive {
  return {
    id: overrides.id ?? generateId(),
    title: overrides.title ?? "Untitled Discount",
    status: overrides.status ?? "draft",
    value: overrides.value ?? { type: "percentage", percentage: 0.1 },
    scope: overrides.scope ?? { type: "all" },
    conditions: overrides.conditions ?? [],
    limit: overrides.limit ?? {},
    schedule: overrides.schedule ?? { startsAt: new Date() },
    code: overrides.code ?? { type: "static", code: "" },
    subscription: overrides.subscription ?? {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    platformId: overrides.platformId,
    platform: overrides.platform,
    extensions: overrides.extensions,
  };
}
