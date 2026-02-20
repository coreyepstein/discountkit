import { useState, useCallback, useRef, useEffect } from "react";

/**
 * A search result item returned by the search function.
 */
export interface SearchResult {
  /** Platform-specific product/collection ID. */
  id: string;
  /** Display title of the product or collection. */
  title: string;
  /** Optional image URL for display. */
  imageUrl?: string;
  /** Any additional metadata. */
  [key: string]: unknown;
}

/**
 * A function that performs a product/collection search on a platform.
 *
 * This is typically derived from the adapter or a separate search API.
 */
export type SearchFunction = (query: string) => Promise<SearchResult[]>;

/**
 * Options for {@link useProductSearch}.
 */
export interface UseProductSearchOptions {
  /** Debounce delay in milliseconds. Defaults to 300ms. */
  debounceMs?: number;
  /** Minimum query length before searching. Defaults to 1. */
  minQueryLength?: number;
}

/**
 * Return type of {@link useProductSearch}.
 */
export interface UseProductSearchReturn {
  /** Current search query. */
  query: string;
  /** Set the search query (triggers debounced search). */
  setQuery: (query: string) => void;
  /** Search results from the last completed search. */
  results: SearchResult[];
  /** Whether a search is currently in progress. */
  loading: boolean;
  /** Error from the last failed search, or null. */
  error: Error | null;
  /** Clear the search query and results. */
  clear: () => void;
}

/**
 * Headless hook for debounced product/collection search.
 *
 * Accepts a search function (derived from a platform adapter or custom API)
 * and provides debounced query management, loading state, and results.
 *
 * @param searchFn - Async function that searches products/collections.
 * @param options - Configuration options (debounce delay, min query length).
 * @returns Search state and controls.
 *
 * @example
 * ```tsx
 * const searchProducts = async (query: string) => {
 *   const res = await fetch(`/api/products?q=${query}`);
 *   return res.json();
 * };
 *
 * const { query, setQuery, results, loading } = useProductSearch(searchProducts);
 *
 * <input value={query} onChange={(e) => setQuery(e.target.value)} />
 * {loading && <span>Searching...</span>}
 * {results.map(r => <div key={r.id}>{r.title}</div>)}
 * ```
 */
export function useProductSearch(
  searchFn: SearchFunction,
  options: UseProductSearchOptions = {},
): UseProductSearchReturn {
  const { debounceMs = 300, minQueryLength = 1 } = options;

  const [query, setQueryState] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef(0);

  const setQuery = useCallback((newQuery: string) => {
    setQueryState(newQuery);
  }, []);

  useEffect(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }

    if (query.length < minQueryLength) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);

    timerRef.current = setTimeout(() => {
      const requestId = ++abortRef.current;

      searchFn(query)
        .then((searchResults) => {
          if (abortRef.current === requestId) {
            setResults(searchResults);
            setError(null);
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (abortRef.current === requestId) {
            setError(
              err instanceof Error ? err : new Error(String(err)),
            );
            setResults([]);
            setLoading(false);
          }
        });
    }, debounceMs);

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, [query, debounceMs, minQueryLength, searchFn]);

  const clear = useCallback(() => {
    setQueryState("");
    setResults([]);
    setLoading(false);
    setError(null);
    abortRef.current++;
  }, []);

  return { query, setQuery, results, loading, error, clear };
}
