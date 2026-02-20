import * as React from "react";

/**
 * Supported theme values.
 *
 * - `"light"` - Light color scheme
 * - `"dark"` - Dark color scheme
 * - `"system"` - Follows OS `prefers-color-scheme`
 */
export type Theme = "light" | "dark" | "system";

/**
 * Context value for the DiscountKit theme provider.
 */
export interface ThemeContextValue {
  /** Current active theme. */
  theme: Theme;
  /** Set the theme. */
  setTheme: (theme: Theme) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

/**
 * Hook to access the current DiscountKit theme.
 *
 * @throws {Error} When used outside a ThemeProvider.
 * @returns The current {@link ThemeContextValue}.
 */
export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a <ThemeProvider>");
  }
  return ctx;
}

/**
 * Props for the {@link ThemeProvider} component.
 */
export interface ThemeProviderProps {
  /** Initial theme. Defaults to `"system"`. */
  defaultTheme?: Theme;
  children: React.ReactNode;
}

/**
 * Provides theme context and sets the `data-dk-theme` attribute
 * on its wrapper element.
 *
 * @example
 * ```tsx
 * import { ThemeProvider } from "@discountkit/ui";
 * import "@discountkit/ui/styles.css";
 *
 * function App() {
 *   return (
 *     <ThemeProvider defaultTheme="dark">
 *       <DiscountForm />
 *     </ThemeProvider>
 *   );
 * }
 * ```
 */
export function ThemeProvider({
  defaultTheme = "system",
  children,
}: ThemeProviderProps): React.ReactElement {
  const [theme, setTheme] = React.useState<Theme>(defaultTheme);

  const value = React.useMemo<ThemeContextValue>(
    () => ({ theme, setTheme }),
    [theme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <div data-dk-theme={theme}>{children}</div>
    </ThemeContext.Provider>
  );
}
