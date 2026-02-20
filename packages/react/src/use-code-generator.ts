import { useState, useCallback, useMemo } from "react";

/**
 * Options for configuring the code generator.
 */
export interface CodeGeneratorOptions {
  /** Prefix to prepend to generated codes. Defaults to "". */
  prefix?: string;
  /** Length of the random portion of the code. Defaults to 8. */
  length?: number;
  /** Character set for code generation. Defaults to "alphanumeric". */
  charset?: "alphanumeric" | "alpha" | "numeric";
  /** Whether to uppercase the generated code. Defaults to true. */
  uppercase?: boolean;
}

/**
 * Return type of {@link useCodeGenerator}.
 */
export interface UseCodeGeneratorReturn {
  /** The currently generated code preview. */
  code: string;
  /** Generate a new random code. */
  generate: () => void;
  /** Set a custom code directly (overrides generated code). */
  setCode: (code: string) => void;
  /** The current prefix being used. */
  prefix: string;
  /** Update the prefix for future code generation. */
  setPrefix: (prefix: string) => void;
}

const CHARSETS = {
  alphanumeric: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  alpha: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  numeric: "0123456789",
} as const;

/**
 * Generates a random string from the given character set.
 */
function generateRandomCode(
  length: number,
  charset: string,
  uppercase: boolean,
): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += charset[Math.floor(Math.random() * charset.length)];
  }
  return uppercase ? result.toUpperCase() : result.toLowerCase();
}

/**
 * Headless hook for generating discount code previews.
 *
 * Provides code generation based on prefix, length, and character set options.
 * Useful for building discount code input UIs with preview functionality.
 *
 * @param options - Configuration for code generation.
 * @returns Generated code, controls, and prefix management.
 *
 * @example
 * ```tsx
 * const { code, generate, prefix, setPrefix } = useCodeGenerator({
 *   prefix: "SUMMER-",
 *   length: 6,
 *   charset: "alphanumeric",
 * });
 *
 * // code might be "SUMMER-A1B2C3"
 * generate(); // regenerate a new random code
 * setPrefix("WINTER-"); // change prefix
 * ```
 */
export function useCodeGenerator(
  options: CodeGeneratorOptions = {},
): UseCodeGeneratorReturn {
  const {
    prefix: initialPrefix = "",
    length = 8,
    charset = "alphanumeric",
    uppercase = true,
  } = options;

  const charsetChars = useMemo(() => CHARSETS[charset], [charset]);

  const [prefix, setPrefixState] = useState(initialPrefix);
  const [code, setCodeState] = useState(() => {
    const random = generateRandomCode(length, CHARSETS[charset], uppercase);
    return `${initialPrefix}${random}`;
  });

  const generate = useCallback(() => {
    const random = generateRandomCode(length, charsetChars, uppercase);
    setCodeState(`${prefix}${random}`);
  }, [length, charsetChars, uppercase, prefix]);

  const setCode = useCallback((newCode: string) => {
    setCodeState(newCode);
  }, []);

  const setPrefix = useCallback(
    (newPrefix: string) => {
      setPrefixState(newPrefix);
      const random = generateRandomCode(length, charsetChars, uppercase);
      setCodeState(`${newPrefix}${random}`);
    },
    [length, charsetChars, uppercase],
  );

  return { code, generate, setCode, prefix, setPrefix };
}
