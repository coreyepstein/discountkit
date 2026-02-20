import * as React from "react";
import type {
  Value,
  Scope,
  Code,
} from "@discountkit/core";
import { IncentiveForm } from "@discountkit/react";
import type {
  IncentiveFormProps,
  IncentiveFormValueProps,
  IncentiveFormScopeProps,
  IncentiveFormConditionsProps,
  IncentiveFormLimitsProps,
  IncentiveFormScheduleProps,
  IncentiveFormCodeProps,
  IncentiveFormSubscriptionProps,
  IncentiveFormCapabilitiesProps,
} from "@discountkit/react";

// ---------------------------------------------------------------------------
// StyledIncentiveForm -- root
// ---------------------------------------------------------------------------

/**
 * Props for the {@link StyledIncentiveForm} root component.
 */
export interface StyledIncentiveFormProps
  extends Omit<IncentiveFormProps, "asChild"> {
  /** Additional CSS class names. */
  className?: string;
}

/**
 * A fully styled incentive form built on @discountkit/react compound components.
 *
 * Renders styled sections for each discount atom with theme support.
 * Import `@discountkit/ui/styles.css` for the default theme stylesheet.
 *
 * @example
 * ```tsx
 * import { StyledIncentiveForm } from "@discountkit/ui";
 * import "@discountkit/ui/styles.css";
 *
 * <StyledIncentiveForm onSubmit={handleSubmit}>
 *   <StyledIncentiveForm.Value />
 *   <StyledIncentiveForm.Code />
 *   <button type="submit" className="dk-button">Create</button>
 * </StyledIncentiveForm>
 * ```
 */
export const StyledIncentiveForm = React.forwardRef<
  HTMLFormElement,
  StyledIncentiveFormProps
>(function StyledIncentiveFormInner({ className, children, ...rest }, ref) {
  const classes = ["dk-styled-form", className].filter(Boolean).join(" ");

  return (
    <IncentiveForm ref={ref} {...rest} data-dk-styled="" className={classes}>
      {children}
    </IncentiveForm>
  );
}) as StyledIncentiveFormComponent;

StyledIncentiveForm.displayName = "StyledIncentiveForm";

// ---------------------------------------------------------------------------
// Value type display names
// ---------------------------------------------------------------------------
const VALUE_TYPE_LABELS: Record<string, string> = {
  percentage: "Percentage",
  fixed_amount: "Fixed Amount",
  free_shipping: "Free Shipping",
  bxgy: "Buy X Get Y",
};

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Value
// ---------------------------------------------------------------------------

/**
 * Props for the styled value sub-component.
 */
export interface StyledValueProps
  extends Omit<IncentiveFormValueProps, "render" | "asChild"> {
  className?: string;
}

/**
 * Styled value section with type selector and value inputs.
 * Renders radio cards for selecting the discount value type
 * and a percentage slider or amount input depending on the type.
 */
const StyledValue = React.forwardRef<HTMLElement, StyledValueProps>(
  function StyledValueInner({ className, ...rest }, ref) {
    return (
      <IncentiveForm.Value
        ref={ref}
        className={className}
        {...rest}
        render={({ value, onChange }) => (
          <>
            <div className="dk-section-label">Discount Type</div>
            <div className="dk-radio-group">
              {(
                ["percentage", "fixed_amount", "free_shipping", "bxgy"] as const
              ).map((type) => (
                <label
                  key={type}
                  className="dk-radio-card"
                  data-selected={String(value.type === type)}
                >
                  <input
                    type="radio"
                    name="dk-value-type"
                    value={type}
                    checked={value.type === type}
                    onChange={() => {
                      const newValue = createDefaultValue(type);
                      onChange(newValue);
                    }}
                  />
                  {VALUE_TYPE_LABELS[type]}
                </label>
              ))}
            </div>
            <ValueEditor value={value} onChange={onChange} />
          </>
        )}
      />
    );
  },
);
StyledValue.displayName = "StyledIncentiveForm.Value";

/**
 * Creates a default Value for the given type.
 */
function createDefaultValue(type: Value["type"]): Value {
  switch (type) {
    case "percentage":
      return { type: "percentage", percentage: 0.1 };
    case "fixed_amount":
      return {
        type: "fixed_amount",
        amount: 10,
        currency: "USD",
      };
    case "free_shipping":
      return { type: "free_shipping" };
    case "bxgy":
      return {
        type: "bxgy",
        customerBuys: { quantity: 2 },
        customerGets: {
          quantity: 1,
          discountValue: { type: "percentage", percentage: 1 },
        },
      };
  }
}

/**
 * Internal component rendering type-specific value controls.
 */
function ValueEditor({
  value,
  onChange,
}: {
  value: Value;
  onChange: (v: Value) => void;
}): React.ReactElement | null {
  switch (value.type) {
    case "percentage":
      return (
        <div className="dk-slider">
          <label className="dk-label">
            Discount percentage
            <input
              type="range"
              className="dk-slider-track"
              min={0}
              max={100}
              step={1}
              value={Math.round(value.percentage * 100)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({
                  ...value,
                  percentage: Number(e.target.value) / 100,
                })
              }
              aria-label="Discount percentage"
            />
          </label>
          <span className="dk-slider-value">
            {Math.round(value.percentage * 100)}%
          </span>
        </div>
      );

    case "fixed_amount":
      return (
        <div className="dk-field-row">
          <label className="dk-label">
            Amount
            <input
              type="number"
              className="dk-input"
              min={0}
              step={0.01}
              value={value.amount}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({ ...value, amount: Number(e.target.value) })
              }
              aria-label="Discount amount"
            />
          </label>
          <label className="dk-label">
            Currency
            <input
              type="text"
              className="dk-input"
              maxLength={3}
              value={value.currency}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({
                  ...value,
                  currency: e.target.value.toUpperCase(),
                })
              }
              aria-label="Currency code"
            />
          </label>
        </div>
      );

    case "free_shipping":
      return (
        <div className="dk-field-row">
          <label className="dk-label">
            Max shipping amount (optional)
            <input
              type="number"
              className="dk-input"
              min={0}
              step={0.01}
              value={value.maxShippingPrice?.amount ?? ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({
                  ...value,
                  maxShippingPrice: e.target.value
                    ? {
                        amount: Number(e.target.value),
                        currency:
                          value.maxShippingPrice?.currency ?? "USD",
                      }
                    : undefined,
                })
              }
              placeholder="No limit"
              aria-label="Maximum shipping price"
            />
          </label>
          <label className="dk-label">
            Currency
            <input
              type="text"
              className="dk-input"
              maxLength={3}
              value={value.maxShippingPrice?.currency ?? "USD"}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                if (value.maxShippingPrice) {
                  onChange({
                    ...value,
                    maxShippingPrice: {
                      ...value.maxShippingPrice,
                      currency: e.target.value.toUpperCase(),
                    },
                  });
                }
              }}
              aria-label="Shipping currency code"
            />
          </label>
        </div>
      );

    case "bxgy":
      return (
        <div className="dk-field-row">
          <label className="dk-label">
            Customer buys (quantity)
            <input
              type="number"
              className="dk-input"
              min={1}
              value={value.customerBuys.quantity}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({
                  ...value,
                  customerBuys: {
                    ...value.customerBuys,
                    quantity: Number(e.target.value),
                  },
                })
              }
              aria-label="Buy quantity"
            />
          </label>
          <label className="dk-label">
            Customer gets (quantity)
            <input
              type="number"
              className="dk-input"
              min={1}
              value={value.customerGets.quantity}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({
                  ...value,
                  customerGets: {
                    ...value.customerGets,
                    quantity: Number(e.target.value),
                  },
                })
              }
              aria-label="Get quantity"
            />
          </label>
        </div>
      );
  }
}

// ---------------------------------------------------------------------------
// Scope type labels
// ---------------------------------------------------------------------------
const SCOPE_TYPE_LABELS: Record<string, string> = {
  all: "All Products",
  products: "Specific Products",
  collections: "Collections",
  variants: "Variants",
};

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Scope
// ---------------------------------------------------------------------------

export interface StyledScopeProps
  extends Omit<IncentiveFormScopeProps, "render" | "asChild"> {
  className?: string;
}

const StyledScope = React.forwardRef<HTMLElement, StyledScopeProps>(
  function StyledScopeInner({ className, ...rest }, ref) {
    return (
      <IncentiveForm.Scope
        ref={ref}
        className={className}
        {...rest}
        render={({ scope, onChange }) => (
          <>
            <div className="dk-section-label">Applies To</div>
            <div className="dk-radio-group">
              {(["all", "products", "collections", "variants"] as const).map(
                (type) => (
                  <label
                    key={type}
                    className="dk-radio-card"
                    data-selected={String(scope.type === type)}
                  >
                    <input
                      type="radio"
                      name="dk-scope-type"
                      value={type}
                      checked={scope.type === type}
                      onChange={() => {
                        const newScope = createDefaultScope(type);
                        onChange(newScope);
                      }}
                    />
                    {SCOPE_TYPE_LABELS[type]}
                  </label>
                ),
              )}
            </div>
            {scope.type !== "all" && (
              <div className="dk-field-hint">
                Use the render prop to provide a product/collection search
                component for ID selection.
              </div>
            )}
          </>
        )}
      />
    );
  },
);
StyledScope.displayName = "StyledIncentiveForm.Scope";

function createDefaultScope(type: Scope["type"]): Scope {
  switch (type) {
    case "all":
      return { type: "all" };
    case "products":
      return { type: "products", ids: ["placeholder"] };
    case "collections":
      return { type: "collections", ids: ["placeholder"] };
    case "variants":
      return { type: "variants", ids: ["placeholder"] };
  }
}

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Conditions
// ---------------------------------------------------------------------------

export interface StyledConditionsProps
  extends Omit<IncentiveFormConditionsProps, "render" | "asChild"> {
  className?: string;
}

const StyledConditions = React.forwardRef<HTMLElement, StyledConditionsProps>(
  function StyledConditionsInner({ className, ...rest }, ref) {
    return (
      <IncentiveForm.Conditions
        ref={ref}
        className={className}
        {...rest}
        render={({ conditions, onChange }) => (
          <>
            <div className="dk-section-label">Conditions</div>
            {conditions.length === 0 && (
              <div className="dk-text-muted dk-text-sm">
                No conditions set. Discount applies to all qualifying orders.
              </div>
            )}
            {conditions.map((cond, i) => (
              <div key={i} className="dk-field-row">
                <span className="dk-chip">
                  {cond.type.replace(/_/g, " ")}
                  <button
                    type="button"
                    className="dk-chip-remove"
                    aria-label={`Remove ${cond.type} condition`}
                    onClick={() => {
                      const next = conditions.filter((_, idx) => idx !== i);
                      onChange(next);
                    }}
                  >
                    x
                  </button>
                </span>
              </div>
            ))}
            <div>
              <button
                type="button"
                className="dk-button dk-button--secondary dk-button--sm"
                onClick={() =>
                  onChange([
                    ...conditions,
                    { type: "minimum_subtotal", amount: 50, currency: "USD" },
                  ])
                }
              >
                + Add condition
              </button>
            </div>
          </>
        )}
      />
    );
  },
);
StyledConditions.displayName = "StyledIncentiveForm.Conditions";

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Limits
// ---------------------------------------------------------------------------

export interface StyledLimitsProps
  extends Omit<IncentiveFormLimitsProps, "render" | "asChild"> {
  className?: string;
}

const StyledLimits = React.forwardRef<HTMLElement, StyledLimitsProps>(
  function StyledLimitsInner({ className, ...rest }, ref) {
    return (
      <IncentiveForm.Limits
        ref={ref}
        className={className}
        {...rest}
        render={({ limit, onChange }) => (
          <>
            <div className="dk-section-label">Usage Limits</div>
            <div className="dk-field-row">
              <label className="dk-label">
                Total uses
                <input
                  type="number"
                  className="dk-input"
                  min={0}
                  value={limit.totalUses ?? ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...limit,
                      totalUses: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                    })
                  }
                  placeholder="Unlimited"
                  aria-label="Total uses limit"
                />
              </label>
              <label className="dk-label">
                Per customer
                <input
                  type="number"
                  className="dk-input"
                  min={0}
                  value={limit.usesPerCustomer ?? ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...limit,
                      usesPerCustomer: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                    })
                  }
                  placeholder="Unlimited"
                  aria-label="Uses per customer limit"
                />
              </label>
            </div>
            <hr className="dk-separator" />
            <div className="dk-section-label">Combines With</div>
            <label className="dk-label-inline">
              <span className="dk-toggle">
                <input
                  type="checkbox"
                  checked={limit.combinesWith?.orderDiscounts ?? false}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...limit,
                      combinesWith: {
                        orderDiscounts: e.target.checked,
                        productDiscounts:
                          limit.combinesWith?.productDiscounts ?? false,
                        shippingDiscounts:
                          limit.combinesWith?.shippingDiscounts ?? false,
                      },
                    })
                  }
                />
                <span className="dk-toggle-track" />
              </span>
              Order discounts
            </label>
            <label className="dk-label-inline">
              <span className="dk-toggle">
                <input
                  type="checkbox"
                  checked={limit.combinesWith?.productDiscounts ?? false}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...limit,
                      combinesWith: {
                        orderDiscounts:
                          limit.combinesWith?.orderDiscounts ?? false,
                        productDiscounts: e.target.checked,
                        shippingDiscounts:
                          limit.combinesWith?.shippingDiscounts ?? false,
                      },
                    })
                  }
                />
                <span className="dk-toggle-track" />
              </span>
              Product discounts
            </label>
            <label className="dk-label-inline">
              <span className="dk-toggle">
                <input
                  type="checkbox"
                  checked={limit.combinesWith?.shippingDiscounts ?? false}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...limit,
                      combinesWith: {
                        orderDiscounts:
                          limit.combinesWith?.orderDiscounts ?? false,
                        productDiscounts:
                          limit.combinesWith?.productDiscounts ?? false,
                        shippingDiscounts: e.target.checked,
                      },
                    })
                  }
                />
                <span className="dk-toggle-track" />
              </span>
              Shipping discounts
            </label>
          </>
        )}
      />
    );
  },
);
StyledLimits.displayName = "StyledIncentiveForm.Limits";

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Schedule
// ---------------------------------------------------------------------------

export interface StyledScheduleProps
  extends Omit<IncentiveFormScheduleProps, "render" | "asChild"> {
  className?: string;
}

const StyledSchedule = React.forwardRef<HTMLElement, StyledScheduleProps>(
  function StyledScheduleInner({ className, ...rest }, ref) {
    return (
      <IncentiveForm.Schedule
        ref={ref}
        className={className}
        {...rest}
        render={({ schedule, onChange }) => (
          <>
            <div className="dk-section-label">Schedule</div>
            <div className="dk-field-row">
              <label className="dk-label">
                Start date
                <input
                  type="datetime-local"
                  className="dk-date-input"
                  value={toDateTimeLocal(schedule.startsAt)}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...schedule,
                      startsAt: new Date(e.target.value),
                    })
                  }
                  aria-label="Start date"
                />
              </label>
              <label className="dk-label">
                End date (optional)
                <input
                  type="datetime-local"
                  className="dk-date-input"
                  value={
                    schedule.endsAt ? toDateTimeLocal(schedule.endsAt) : ""
                  }
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...schedule,
                      endsAt: e.target.value
                        ? new Date(e.target.value)
                        : undefined,
                    })
                  }
                  aria-label="End date"
                />
              </label>
            </div>
          </>
        )}
      />
    );
  },
);
StyledSchedule.displayName = "StyledIncentiveForm.Schedule";

/**
 * Convert a Date to datetime-local input value (YYYY-MM-DDTHH:MM).
 */
function toDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// ---------------------------------------------------------------------------
// Code type labels
// ---------------------------------------------------------------------------
const CODE_TYPE_LABELS: Record<string, string> = {
  static: "Static Code",
  dynamic: "Dynamic (Auto-generated)",
  auto_apply: "Auto-Apply",
};

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Code
// ---------------------------------------------------------------------------

export interface StyledCodeProps
  extends Omit<IncentiveFormCodeProps, "render" | "asChild"> {
  className?: string;
}

const StyledCode = React.forwardRef<HTMLElement, StyledCodeProps>(
  function StyledCodeInner({ className, ...rest }, ref) {
    return (
      <IncentiveForm.Code
        ref={ref}
        className={className}
        {...rest}
        render={({ code, onChange }) => (
          <>
            <div className="dk-section-label">Discount Code</div>
            <div className="dk-radio-group">
              {(["static", "dynamic", "auto_apply"] as const).map((type) => (
                <label
                  key={type}
                  className="dk-radio-card"
                  data-selected={String(code.type === type)}
                >
                  <input
                    type="radio"
                    name="dk-code-type"
                    value={type}
                    checked={code.type === type}
                    onChange={() => {
                      const newCode = createDefaultCode(type);
                      onChange(newCode);
                    }}
                  />
                  {CODE_TYPE_LABELS[type]}
                </label>
              ))}
            </div>
            <CodeEditor code={code} onChange={onChange} />
          </>
        )}
      />
    );
  },
);
StyledCode.displayName = "StyledIncentiveForm.Code";

function createDefaultCode(type: Code["type"]): Code {
  switch (type) {
    case "static":
      return { type: "static", code: "" };
    case "dynamic":
      return { type: "dynamic" };
    case "auto_apply":
      return { type: "auto_apply" };
  }
}

function CodeEditor({
  code,
  onChange,
}: {
  code: Code;
  onChange: (c: Code) => void;
}): React.ReactElement | null {
  if (code.type === "static") {
    return (
      <label className="dk-label">
        Code
        <input
          type="text"
          className="dk-input"
          value={code.code ?? ""}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            onChange({ ...code, code: e.target.value.toUpperCase() })
          }
          placeholder="e.g. SUMMER25"
          aria-label="Discount code"
        />
      </label>
    );
  }

  if (code.type === "dynamic") {
    return (
      <label className="dk-label">
        Prefix (optional)
        <input
          type="text"
          className="dk-input"
          value={code.prefix ?? ""}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            onChange({
              ...code,
              prefix: e.target.value.toUpperCase() || undefined,
            })
          }
          placeholder="e.g. VIP"
          aria-label="Code prefix"
        />
      </label>
    );
  }

  return (
    <div className="dk-text-muted dk-text-sm">
      This discount will be automatically applied at checkout.
    </div>
  );
}

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Subscription
// ---------------------------------------------------------------------------

export interface StyledSubscriptionProps
  extends Omit<IncentiveFormSubscriptionProps, "render" | "asChild"> {
  className?: string;
}

const StyledSubscription = React.forwardRef<
  HTMLElement,
  StyledSubscriptionProps
>(function StyledSubscriptionInner({ className, ...rest }, ref) {
  return (
    <IncentiveForm.Subscription
      ref={ref}
      className={className}
      {...rest}
      render={({ subscription, onChange }) => (
        <>
          <div className="dk-section-label">Purchase Type</div>
          <label className="dk-label-inline">
            <span className="dk-toggle">
              <input
                type="checkbox"
                checked={subscription.appliesOnOneTimePurchase}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  onChange({
                    ...subscription,
                    appliesOnOneTimePurchase: e.target.checked,
                  })
                }
              />
              <span className="dk-toggle-track" />
            </span>
            One-time purchases
          </label>
          <label className="dk-label-inline">
            <span className="dk-toggle">
              <input
                type="checkbox"
                checked={subscription.appliesOnSubscription}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  onChange({
                    ...subscription,
                    appliesOnSubscription: e.target.checked,
                  })
                }
              />
              <span className="dk-toggle-track" />
            </span>
            Subscriptions
          </label>
          {subscription.appliesOnSubscription && (
            <label className="dk-label">
              Recurring cycle limit (optional)
              <input
                type="number"
                className="dk-input"
                min={1}
                value={subscription.recurringCycleLimit ?? ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  onChange({
                    ...subscription,
                    recurringCycleLimit: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
                placeholder="Unlimited"
                aria-label="Recurring cycle limit"
              />
            </label>
          )}
        </>
      )}
    />
  );
});
StyledSubscription.displayName = "StyledIncentiveForm.Subscription";

// ---------------------------------------------------------------------------
// StyledIncentiveForm.Capabilities
// ---------------------------------------------------------------------------

export interface StyledCapabilitiesProps
  extends Omit<IncentiveFormCapabilitiesProps, "render" | "asChild"> {
  className?: string;
}

const StyledCapabilities = React.forwardRef<
  HTMLElement,
  StyledCapabilitiesProps
>(function StyledCapabilitiesInner({ className, ...rest }, ref) {
  return (
    <IncentiveForm.Capabilities
      ref={ref}
      className={className}
      {...rest}
      render={({ result }) => {
        if (!result) return null;

        if (result.valid && result.warnings.length === 0) {
          return (
            <>
              <div className="dk-section-label">Platform Compatibility</div>
              <span className="dk-capability-badge dk-capability-badge--success">
                All features supported
              </span>
            </>
          );
        }

        return (
          <>
            <div className="dk-section-label">Platform Compatibility</div>
            {result.errors.map((err) => (
              <span
                key={err.feature}
                className="dk-capability-badge dk-capability-badge--error"
              >
                {err.message}
              </span>
            ))}
            {result.warnings.map((warn) => (
              <span
                key={warn.feature}
                className="dk-capability-badge dk-capability-badge--warning"
              >
                {warn.message}
              </span>
            ))}
          </>
        );
      }}
    />
  );
});
StyledCapabilities.displayName = "StyledIncentiveForm.Capabilities";

// ---------------------------------------------------------------------------
// Composite type with sub-components
// ---------------------------------------------------------------------------

/**
 * The StyledIncentiveForm component with all attached sub-components.
 */
export interface StyledIncentiveFormComponent
  extends React.ForwardRefExoticComponent<
    StyledIncentiveFormProps & React.RefAttributes<HTMLFormElement>
  > {
  Value: typeof StyledValue;
  Scope: typeof StyledScope;
  Conditions: typeof StyledConditions;
  Limits: typeof StyledLimits;
  Schedule: typeof StyledSchedule;
  Code: typeof StyledCode;
  Subscription: typeof StyledSubscription;
  Capabilities: typeof StyledCapabilities;
}

// Attach sub-components
(StyledIncentiveForm as StyledIncentiveFormComponent).Value = StyledValue;
(StyledIncentiveForm as StyledIncentiveFormComponent).Scope = StyledScope;
(StyledIncentiveForm as StyledIncentiveFormComponent).Conditions =
  StyledConditions;
(StyledIncentiveForm as StyledIncentiveFormComponent).Limits = StyledLimits;
(StyledIncentiveForm as StyledIncentiveFormComponent).Schedule = StyledSchedule;
(StyledIncentiveForm as StyledIncentiveFormComponent).Code = StyledCode;
(StyledIncentiveForm as StyledIncentiveFormComponent).Subscription =
  StyledSubscription;
(StyledIncentiveForm as StyledIncentiveFormComponent).Capabilities =
  StyledCapabilities;
