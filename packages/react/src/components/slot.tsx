import * as React from "react";

/**
 * Props for the {@link Slot} component.
 *
 * @remarks
 * The Slot component merges its props onto its single child element,
 * following the Radix UI `asChild` pattern. This enables consumers
 * to replace the rendered DOM element while preserving behavior.
 */
export interface SlotProps extends React.HTMLAttributes<HTMLElement> {
  children?: React.ReactNode;
}

/**
 * Merges two refs into a single callback ref.
 *
 * @internal
 */
function composeRefs<T>(
  ...refs: Array<React.Ref<T> | undefined>
): React.RefCallback<T> {
  return (node) => {
    for (const ref of refs) {
      if (typeof ref === "function") {
        ref(node);
      } else if (ref != null) {
        (ref as React.MutableRefObject<T | null>).current = node;
      }
    }
  };
}

/**
 * Merges two sets of props, composing event handlers and className strings.
 *
 * @internal
 */
function mergeProps(
  slotProps: Record<string, unknown>,
  childProps: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...slotProps };

  for (const key of Object.keys(childProps)) {
    const slotValue = slotProps[key];
    const childValue = childProps[key];

    if (key === "style") {
      merged[key] = { ...(slotValue as object), ...(childValue as object) };
    } else if (key === "className") {
      merged[key] = [slotValue, childValue].filter(Boolean).join(" ");
    } else if (/^on[A-Z]/.test(key)) {
      // Compose event handlers
      if (typeof slotValue === "function" && typeof childValue === "function") {
        merged[key] = (...args: unknown[]) => {
          (childValue as (...a: unknown[]) => void)(...args);
          (slotValue as (...a: unknown[]) => void)(...args);
        };
      } else {
        merged[key] = childValue ?? slotValue;
      }
    } else {
      merged[key] = childValue !== undefined ? childValue : slotValue;
    }
  }

  return merged;
}

/**
 * A component that merges its props onto its single child element.
 *
 * Used to implement the `asChild` prop pattern (Radix UI convention).
 * When `asChild` is true on a compound component, the component renders
 * a Slot instead of its default DOM element, forwarding all props and
 * refs to the consumer's child element.
 *
 * @remarks
 * Expects exactly one React element child. Fragments, strings, and
 * multiple children will throw in development.
 *
 * @example
 * ```tsx
 * // Instead of rendering a <div>, merge props onto the child <section>
 * <Slot data-dk-value="" role="group">
 *   <section className="my-class">Content</section>
 * </Slot>
 * // Renders: <section data-dk-value="" role="group" className="my-class">Content</section>
 * ```
 */
export const Slot = React.forwardRef<HTMLElement, SlotProps>(
  (props, forwardedRef) => {
    const { children, ...slotProps } = props;

    if (!React.isValidElement(children)) {
      return null;
    }

    const childRef = (children as unknown as { ref?: React.Ref<HTMLElement> })
      .ref;

    return React.cloneElement(
      children as React.ReactElement<Record<string, unknown>>,
      {
        ...mergeProps(slotProps, children.props as Record<string, unknown>),
        ref: composeRefs(forwardedRef, childRef),
      },
    );
  },
);

Slot.displayName = "Slot";
