/**
 * @discountkit/ui
 *
 * Styled UI kit with theme support for DiscountKit.
 *
 * @remarks
 * Import `@discountkit/ui/styles.css` for the default theme stylesheet.
 *
 * @example
 * ```tsx
 * import { ThemeProvider, StyledIncentiveForm } from "@discountkit/ui";
 * import "@discountkit/ui/styles.css";
 *
 * function App() {
 *   return (
 *     <ThemeProvider defaultTheme="dark">
 *       <StyledIncentiveForm onSubmit={handleSubmit}>
 *         <StyledIncentiveForm.Value />
 *         <StyledIncentiveForm.Code />
 *         <button type="submit" className="dk-button">Create</button>
 *       </StyledIncentiveForm>
 *     </ThemeProvider>
 *   );
 * }
 * ```
 */
export const VERSION = "0.0.1";

// Theme
export { ThemeProvider, useTheme } from "./theme.js";
export type { Theme, ThemeContextValue, ThemeProviderProps } from "./theme.js";

// Styled compound components
export { StyledIncentiveForm } from "./styled-form.js";
export type {
  StyledIncentiveFormProps,
  StyledIncentiveFormComponent,
  StyledValueProps,
  StyledScopeProps,
  StyledConditionsProps,
  StyledLimitsProps,
  StyledScheduleProps,
  StyledCodeProps,
  StyledSubscriptionProps,
  StyledCapabilitiesProps,
} from "./styled-form.js";
