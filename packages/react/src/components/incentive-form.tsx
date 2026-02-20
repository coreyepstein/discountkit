import * as React from "react";
import type {
  Incentive,
  Value,
  Scope,
  Condition,
  Limit,
  Schedule,
  Code,
  Subscription,
  PlatformAdapter,
  ValidationResult,
} from "@discountkit/core";
import type { UseIncentiveReturn } from "../use-incentive.js";
import { useIncentive } from "../use-incentive.js";
import { Slot } from "./slot.js";

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

/**
 * Shape of the IncentiveForm context value.
 *
 * @remarks
 * Provides the full {@link UseIncentiveReturn} so that any sub-component
 * can read or mutate incentive state without prop drilling.
 */
export interface IncentiveFormContextValue extends UseIncentiveReturn {
  /** Optional platform adapter for capability validation. */
  adapter?: PlatformAdapter<unknown>;
}

const IncentiveFormContext =
  React.createContext<IncentiveFormContextValue | null>(null);

/**
 * Hook to access the IncentiveForm context.
 *
 * @throws {Error} When used outside an IncentiveForm provider.
 * @returns The current {@link IncentiveFormContextValue}.
 */
export function useIncentiveFormContext(): IncentiveFormContextValue {
  const ctx = React.useContext(IncentiveFormContext);
  if (!ctx) {
    throw new Error(
      "useIncentiveFormContext must be used within an <IncentiveForm>",
    );
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Polymorphic render helper
// ---------------------------------------------------------------------------

/**
 * Common props shared by all compound sub-components.
 */
interface CompoundProps {
  /**
   * When true, the component does not render its own DOM element.
   * Instead it merges its props onto its single child element (Radix pattern).
   */
  asChild?: boolean;
  children?: React.ReactNode;
}

/**
 * Renders either a Slot (when `asChild` is true) or the given default element.
 *
 * @internal
 */
function renderElement(
  Tag: keyof React.JSX.IntrinsicElements,
  {
    asChild,
    children,
    ...rest
  }: CompoundProps & Record<string, unknown>,
  ref: React.Ref<HTMLElement>,
): React.ReactElement {
  if (asChild) {
    return (
      <Slot ref={ref} {...rest}>
        {children}
      </Slot>
    );
  }
  return React.createElement(Tag, { ...rest, ref }, children);
}

// ---------------------------------------------------------------------------
// IncentiveForm (root)
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveForm} root component.
 */
export interface IncentiveFormProps
  extends Omit<React.FormHTMLAttributes<HTMLFormElement>, "onSubmit"> {
  /** Optional initial incentive state to populate the form. */
  initial?: Partial<Incentive>;
  /** Optional platform adapter for capability validation within sub-components. */
  adapter?: PlatformAdapter<unknown>;
  /**
   * When true, renders a Slot instead of a `<form>` element.
   */
  asChild?: boolean;
  /**
   * Called when the form is submitted with a valid incentive.
   * The default form submit event is always prevented.
   */
  onSubmit?: (incentive: Incentive) => void;
  children?: React.ReactNode;
}

/**
 * Root compound component providing incentive form context.
 *
 * Wraps children in a `<form>` element (or Slot if `asChild`) and provides
 * incentive state management to all nested sub-components via React context.
 *
 * @remarks
 * Uses the {@link useIncentive} hook internally for state management.
 * All sub-components (Value, Scope, Conditions, etc.) must be nested within
 * an IncentiveForm to function.
 *
 * @example
 * ```tsx
 * <IncentiveForm initial={{ title: "Summer Sale" }} onSubmit={handleSubmit}>
 *   <IncentiveForm.Value />
 *   <IncentiveForm.Scope />
 *   <IncentiveForm.Code />
 *   <button type="submit">Create Discount</button>
 * </IncentiveForm>
 * ```
 */
export const IncentiveForm = React.forwardRef<
  HTMLFormElement,
  IncentiveFormProps
>(function IncentiveFormInner(
  { initial, adapter, asChild, onSubmit, children, ...formProps },
  ref,
) {
  const hook = useIncentive(initial);
  const ctxValue = React.useMemo<IncentiveFormContextValue>(
    () => ({ ...hook, adapter }),
    [hook, adapter],
  );

  const handleSubmit = React.useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (hook.validate()) {
        onSubmit?.(hook.incentive);
      }
    },
    [hook, onSubmit],
  );

  const formElement = asChild ? (
    <Slot
      ref={ref as React.Ref<HTMLElement>}
      data-dk-form=""
      onSubmit={handleSubmit as unknown as React.FormEventHandler<HTMLElement>}
      {...formProps}
    >
      {children}
    </Slot>
  ) : (
    <form
      ref={ref}
      data-dk-form=""
      onSubmit={handleSubmit}
      {...formProps}
    >
      {children}
    </form>
  );

  return (
    <IncentiveFormContext.Provider value={ctxValue}>
      {formElement}
    </IncentiveFormContext.Provider>
  );
}) as IncentiveFormComponent;

// ---------------------------------------------------------------------------
// IncentiveForm.Value
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormValue} sub-component.
 */
export interface IncentiveFormValueProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Optional render prop receiving the current value and a setter.
   * When provided, children are ignored and the render prop output is used.
   */
  render?: (props: {
    value: Value;
    onChange: (value: Value) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the discount value section.
 *
 * Renders a container with `data-dk-value` and `data-dk-value-type` attributes.
 * Use the `render` prop or nest custom controls to edit the value atom.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Value render={({ value, onChange }) => (
 *   <select
 *     value={value.type}
 *     onChange={(e) => onChange({ ...value, type: e.target.value as any })}
 *   >
 *     <option value="percentage">Percentage</option>
 *     <option value="fixed_amount">Fixed Amount</option>
 *   </select>
 * )} />
 * ```
 */
const IncentiveFormValue = React.forwardRef<
  HTMLElement,
  IncentiveFormValueProps
>(function IncentiveFormValueInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (value: Value) => ctx.setField("value", value),
    [ctx],
  );

  const content = render
    ? render({ value: ctx.incentive.value, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-value": "",
      "data-dk-value-type": ctx.incentive.value.type,
      role: "group",
      "aria-label": "Discount value",
      children: content,
    },
    ref,
  );
});
IncentiveFormValue.displayName = "IncentiveForm.Value";

// ---------------------------------------------------------------------------
// IncentiveForm.Scope
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormScope} sub-component.
 */
export interface IncentiveFormScopeProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom scope editing UI.
   */
  render?: (props: {
    scope: Scope;
    onChange: (scope: Scope) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the discount scope section.
 *
 * Renders a container with `data-dk-scope` and `data-dk-scope-type` attributes.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Scope render={({ scope, onChange }) => (
 *   <fieldset>
 *     <legend>Applies to</legend>
 *     <label>
 *       <input
 *         type="radio"
 *         checked={scope.type === "all"}
 *         onChange={() => onChange({ type: "all" })}
 *       />
 *       All products
 *     </label>
 *   </fieldset>
 * )} />
 * ```
 */
const IncentiveFormScope = React.forwardRef<
  HTMLElement,
  IncentiveFormScopeProps
>(function IncentiveFormScopeInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (scope: Scope) => ctx.setField("scope", scope),
    [ctx],
  );

  const content = render
    ? render({ scope: ctx.incentive.scope, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-scope": "",
      "data-dk-scope-type": ctx.incentive.scope.type,
      role: "group",
      "aria-label": "Discount scope",
      children: content,
    },
    ref,
  );
});
IncentiveFormScope.displayName = "IncentiveForm.Scope";

// ---------------------------------------------------------------------------
// IncentiveForm.Conditions
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormConditions} sub-component.
 */
export interface IncentiveFormConditionsProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom conditions editing UI.
   */
  render?: (props: {
    conditions: Condition[];
    onChange: (conditions: Condition[]) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the discount conditions section.
 *
 * Renders a container with `data-dk-conditions` and `data-dk-conditions-count`
 * attributes. Conditions are prerequisites (AND-ed) for the discount to apply.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Conditions render={({ conditions, onChange }) => (
 *   <div>
 *     <p>{conditions.length} condition(s)</p>
 *     <button onClick={() => onChange([...conditions, { type: "minimum_quantity", quantity: 2 }])}>
 *       Add minimum quantity
 *     </button>
 *   </div>
 * )} />
 * ```
 */
const IncentiveFormConditions = React.forwardRef<
  HTMLElement,
  IncentiveFormConditionsProps
>(function IncentiveFormConditionsInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (conditions: Condition[]) => ctx.setField("conditions", conditions),
    [ctx],
  );

  const content = render
    ? render({ conditions: ctx.incentive.conditions, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-conditions": "",
      "data-dk-conditions-count": String(ctx.incentive.conditions.length),
      role: "group",
      "aria-label": "Discount conditions",
      children: content,
    },
    ref,
  );
});
IncentiveFormConditions.displayName = "IncentiveForm.Conditions";

// ---------------------------------------------------------------------------
// IncentiveForm.Limits
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormLimits} sub-component.
 */
export interface IncentiveFormLimitsProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom limits editing UI.
   */
  render?: (props: {
    limit: Limit;
    onChange: (limit: Limit) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the discount usage limits section.
 *
 * Renders a container with `data-dk-limits` attribute.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Limits render={({ limit, onChange }) => (
 *   <label>
 *     Total uses
 *     <input
 *       type="number"
 *       value={limit.totalUses ?? ""}
 *       onChange={(e) => onChange({ ...limit, totalUses: Number(e.target.value) || undefined })}
 *     />
 *   </label>
 * )} />
 * ```
 */
const IncentiveFormLimits = React.forwardRef<
  HTMLElement,
  IncentiveFormLimitsProps
>(function IncentiveFormLimitsInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (limit: Limit) => ctx.setField("limit", limit),
    [ctx],
  );

  const content = render
    ? render({ limit: ctx.incentive.limit, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-limits": "",
      role: "group",
      "aria-label": "Usage limits",
      children: content,
    },
    ref,
  );
});
IncentiveFormLimits.displayName = "IncentiveForm.Limits";

// ---------------------------------------------------------------------------
// IncentiveForm.Schedule
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormSchedule} sub-component.
 */
export interface IncentiveFormScheduleProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom schedule editing UI.
   */
  render?: (props: {
    schedule: Schedule;
    onChange: (schedule: Schedule) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the discount schedule section.
 *
 * Renders a container with `data-dk-schedule` attribute.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Schedule render={({ schedule, onChange }) => (
 *   <div>
 *     <label>
 *       Start date
 *       <input
 *         type="datetime-local"
 *         value={schedule.startsAt.toISOString().slice(0, 16)}
 *         onChange={(e) => onChange({ ...schedule, startsAt: new Date(e.target.value) })}
 *       />
 *     </label>
 *   </div>
 * )} />
 * ```
 */
const IncentiveFormSchedule = React.forwardRef<
  HTMLElement,
  IncentiveFormScheduleProps
>(function IncentiveFormScheduleInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (schedule: Schedule) => ctx.setField("schedule", schedule),
    [ctx],
  );

  const content = render
    ? render({ schedule: ctx.incentive.schedule, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-schedule": "",
      role: "group",
      "aria-label": "Schedule",
      children: content,
    },
    ref,
  );
});
IncentiveFormSchedule.displayName = "IncentiveForm.Schedule";

// ---------------------------------------------------------------------------
// IncentiveForm.Code
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormCode} sub-component.
 */
export interface IncentiveFormCodeProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom code editing UI.
   */
  render?: (props: {
    code: Code;
    onChange: (code: Code) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the discount code section.
 *
 * Renders a container with `data-dk-code` and `data-dk-code-type` attributes.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Code render={({ code, onChange }) => (
 *   <div>
 *     <input
 *       type="text"
 *       value={code.code ?? ""}
 *       onChange={(e) => onChange({ ...code, code: e.target.value })}
 *       placeholder="Enter discount code"
 *       aria-label="Discount code"
 *     />
 *   </div>
 * )} />
 * ```
 */
const IncentiveFormCode = React.forwardRef<
  HTMLElement,
  IncentiveFormCodeProps
>(function IncentiveFormCodeInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (code: Code) => ctx.setField("code", code),
    [ctx],
  );

  const content = render
    ? render({ code: ctx.incentive.code, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-code": "",
      "data-dk-code-type": ctx.incentive.code.type,
      role: "group",
      "aria-label": "Discount code",
      children: content,
    },
    ref,
  );
});
IncentiveFormCode.displayName = "IncentiveForm.Code";

// ---------------------------------------------------------------------------
// IncentiveForm.Subscription
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormSubscription} sub-component.
 */
export interface IncentiveFormSubscriptionProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom subscription editing UI.
   */
  render?: (props: {
    subscription: Subscription;
    onChange: (subscription: Subscription) => void;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for the subscription purchase applicability section.
 *
 * Renders a container with `data-dk-subscription` attribute and
 * `data-dk-one-time` / `data-dk-recurring` data attributes reflecting state.
 *
 * @example
 * ```tsx
 * <IncentiveForm.Subscription render={({ subscription, onChange }) => (
 *   <fieldset>
 *     <legend>Purchase type</legend>
 *     <label>
 *       <input
 *         type="checkbox"
 *         checked={subscription.appliesOnOneTimePurchase}
 *         onChange={(e) => onChange({ ...subscription, appliesOnOneTimePurchase: e.target.checked })}
 *       />
 *       One-time purchases
 *     </label>
 *     <label>
 *       <input
 *         type="checkbox"
 *         checked={subscription.appliesOnSubscription}
 *         onChange={(e) => onChange({ ...subscription, appliesOnSubscription: e.target.checked })}
 *       />
 *       Subscriptions
 *     </label>
 *   </fieldset>
 * )} />
 * ```
 */
const IncentiveFormSubscription = React.forwardRef<
  HTMLElement,
  IncentiveFormSubscriptionProps
>(function IncentiveFormSubscriptionInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();
  const onChange = React.useCallback(
    (subscription: Subscription) =>
      ctx.setField("subscription", subscription),
    [ctx],
  );

  const content = render
    ? render({ subscription: ctx.incentive.subscription, onChange })
    : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-subscription": "",
      "data-dk-one-time": String(
        ctx.incentive.subscription.appliesOnOneTimePurchase,
      ),
      "data-dk-recurring": String(
        ctx.incentive.subscription.appliesOnSubscription,
      ),
      role: "group",
      "aria-label": "Subscription settings",
      children: content,
    },
    ref,
  );
});
IncentiveFormSubscription.displayName = "IncentiveForm.Subscription";

// ---------------------------------------------------------------------------
// IncentiveForm.Capabilities
// ---------------------------------------------------------------------------

/**
 * Props for the {@link IncentiveFormCapabilities} sub-component.
 */
export interface IncentiveFormCapabilitiesProps
  extends React.HTMLAttributes<HTMLElement>,
    CompoundProps {
  /**
   * Render prop for custom capability validation UI.
   */
  render?: (props: {
    result: ValidationResult | null;
  }) => React.ReactNode;
}

/**
 * Compound sub-component for displaying platform capability validation.
 *
 * Validates the current incentive against the adapter provided to the root
 * IncentiveForm. Renders `data-dk-capabilities`, `data-dk-valid`,
 * `data-dk-warning-count`, and `data-dk-error-count` attributes.
 *
 * If no adapter is provided to IncentiveForm, `result` will be `null`.
 *
 * @example
 * ```tsx
 * <IncentiveForm adapter={shopifyAdapter}>
 *   <IncentiveForm.Capabilities render={({ result }) => {
 *     if (!result) return null;
 *     return (
 *       <div role="alert">
 *         {result.warnings.map(w => <p key={w.feature}>{w.message}</p>)}
 *         {result.errors.map(e => <p key={e.feature}>{e.message}</p>)}
 *       </div>
 *     );
 *   }} />
 * </IncentiveForm>
 * ```
 */
const IncentiveFormCapabilities = React.forwardRef<
  HTMLElement,
  IncentiveFormCapabilitiesProps
>(function IncentiveFormCapabilitiesInner(
  { asChild, render, children, ...rest },
  ref,
) {
  const ctx = useIncentiveFormContext();

  const result = React.useMemo<ValidationResult | null>(() => {
    if (!ctx.adapter) return null;
    return ctx.adapter.validateCapabilities(ctx.incentive);
  }, [ctx.adapter, ctx.incentive]);

  const content = render ? render({ result }) : children;

  return renderElement(
    "div",
    {
      ...rest,
      asChild,
      "data-dk-capabilities": "",
      "data-dk-valid": result ? String(result.valid) : undefined,
      "data-dk-warning-count": result
        ? String(result.warnings.length)
        : undefined,
      "data-dk-error-count": result
        ? String(result.errors.length)
        : undefined,
      role: "status",
      "aria-live": "polite",
      "aria-label": "Platform capability validation",
      children: content,
    },
    ref,
  );
});
IncentiveFormCapabilities.displayName = "IncentiveForm.Capabilities";

// ---------------------------------------------------------------------------
// Composite type with sub-components
// ---------------------------------------------------------------------------

/**
 * The IncentiveForm component with all attached sub-components.
 */
export interface IncentiveFormComponent
  extends React.ForwardRefExoticComponent<
    IncentiveFormProps & React.RefAttributes<HTMLFormElement>
  > {
  /** Discount value sub-component. */
  Value: typeof IncentiveFormValue;
  /** Discount scope sub-component. */
  Scope: typeof IncentiveFormScope;
  /** Discount conditions sub-component. */
  Conditions: typeof IncentiveFormConditions;
  /** Usage limits sub-component. */
  Limits: typeof IncentiveFormLimits;
  /** Schedule sub-component. */
  Schedule: typeof IncentiveFormSchedule;
  /** Discount code sub-component. */
  Code: typeof IncentiveFormCode;
  /** Subscription settings sub-component. */
  Subscription: typeof IncentiveFormSubscription;
  /** Platform capability validation sub-component. */
  Capabilities: typeof IncentiveFormCapabilities;
}

// Attach sub-components
(IncentiveForm as IncentiveFormComponent).Value = IncentiveFormValue;
(IncentiveForm as IncentiveFormComponent).Scope = IncentiveFormScope;
(IncentiveForm as IncentiveFormComponent).Conditions =
  IncentiveFormConditions;
(IncentiveForm as IncentiveFormComponent).Limits = IncentiveFormLimits;
(IncentiveForm as IncentiveFormComponent).Schedule = IncentiveFormSchedule;
(IncentiveForm as IncentiveFormComponent).Code = IncentiveFormCode;
(IncentiveForm as IncentiveFormComponent).Subscription =
  IncentiveFormSubscription;
(IncentiveForm as IncentiveFormComponent).Capabilities =
  IncentiveFormCapabilities;
