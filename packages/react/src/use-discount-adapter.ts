import { useState, useCallback } from "react";
import type {
  Incentive,
  PlatformAdapter,
  PlatformResult,
  ListFilters,
  DiscountKitError,
} from "@discountkit/core";

/**
 * State for an async adapter operation.
 */
export interface OperationState<T> {
  /** The data from the last successful operation. */
  data: T | null;
  /** Whether the operation is currently in progress. */
  loading: boolean;
  /** Error from the last failed operation, or null. */
  error: DiscountKitError | null;
}

/**
 * Return type of {@link useDiscountAdapter}.
 */
export interface UseDiscountAdapterReturn<T> {
  /** Create a discount on the platform. */
  create: (incentive: Incentive) => Promise<PlatformResult<T>>;
  /** Read a discount by its platform ID. */
  read: (id: string) => Promise<PlatformResult<T>>;
  /** Update an existing discount. */
  update: (id: string, incentive: Incentive) => Promise<PlatformResult<T>>;
  /** Delete a discount by its platform ID. */
  remove: (id: string) => Promise<PlatformResult<boolean>>;
  /** List discounts with optional filters. */
  list: (filters?: ListFilters) => Promise<PlatformResult<T[]>>;
  /** State from the last create operation. */
  createState: OperationState<T>;
  /** State from the last read operation. */
  readState: OperationState<T>;
  /** State from the last update operation. */
  updateState: OperationState<T>;
  /** State from the last delete operation. */
  deleteState: OperationState<boolean>;
  /** State from the last list operation. */
  listState: OperationState<T[]>;
}

function initialState<T>(): OperationState<T> {
  return { data: null, loading: false, error: null };
}

/**
 * Headless hook for performing CRUD operations against a platform adapter.
 *
 * Wraps each adapter method with loading/error state management.
 * Generic over the adapter's platform type — works with any adapter.
 *
 * @typeParam T - The platform's native discount type.
 * @param adapter - A platform adapter instance.
 * @returns CRUD methods with associated loading/error states.
 *
 * @example
 * ```tsx
 * const adapter = new ShopifyAdapter({ shop, accessToken });
 * const { create, createState } = useDiscountAdapter(adapter);
 *
 * await create(incentive);
 * if (createState.loading) console.log("Creating...");
 * if (createState.error) console.error(createState.error.message);
 * ```
 */
export function useDiscountAdapter<T>(
  adapter: PlatformAdapter<T>,
): UseDiscountAdapterReturn<T> {
  const [createState, setCreateState] = useState<OperationState<T>>(
    initialState,
  );
  const [readState, setReadState] = useState<OperationState<T>>(initialState);
  const [updateState, setUpdateState] = useState<OperationState<T>>(
    initialState,
  );
  const [deleteState, setDeleteState] = useState<OperationState<boolean>>(
    initialState,
  );
  const [listState, setListState] = useState<OperationState<T[]>>(
    initialState,
  );

  const create = useCallback(
    async (incentive: Incentive): Promise<PlatformResult<T>> => {
      setCreateState({ data: null, loading: true, error: null });
      const result = await adapter.create(incentive);
      if (result.success) {
        setCreateState({ data: result.data, loading: false, error: null });
      } else {
        setCreateState({
          data: null,
          loading: false,
          error: result.error,
        });
      }
      return result;
    },
    [adapter],
  );

  const read = useCallback(
    async (id: string): Promise<PlatformResult<T>> => {
      setReadState({ data: null, loading: true, error: null });
      const result = await adapter.read(id);
      if (result.success) {
        setReadState({ data: result.data, loading: false, error: null });
      } else {
        setReadState({
          data: null,
          loading: false,
          error: result.error,
        });
      }
      return result;
    },
    [adapter],
  );

  const update = useCallback(
    async (
      id: string,
      incentive: Incentive,
    ): Promise<PlatformResult<T>> => {
      setUpdateState({ data: null, loading: true, error: null });
      const result = await adapter.update(id, incentive);
      if (result.success) {
        setUpdateState({ data: result.data, loading: false, error: null });
      } else {
        setUpdateState({
          data: null,
          loading: false,
          error: result.error,
        });
      }
      return result;
    },
    [adapter],
  );

  const remove = useCallback(
    async (id: string): Promise<PlatformResult<boolean>> => {
      setDeleteState({ data: null, loading: true, error: null });
      const result = await adapter.delete(id);
      if (result.success) {
        setDeleteState({ data: result.data, loading: false, error: null });
      } else {
        setDeleteState({
          data: null,
          loading: false,
          error: result.error,
        });
      }
      return result;
    },
    [adapter],
  );

  const list = useCallback(
    async (filters?: ListFilters): Promise<PlatformResult<T[]>> => {
      setListState({ data: null, loading: true, error: null });
      const result = await adapter.list(filters);
      if (result.success) {
        setListState({ data: result.data, loading: false, error: null });
      } else {
        setListState({
          data: null,
          loading: false,
          error: result.error,
        });
      }
      return result;
    },
    [adapter],
  );

  return {
    create,
    read,
    update,
    remove,
    list,
    createState,
    readState,
    updateState,
    deleteState,
    listState,
  };
}
