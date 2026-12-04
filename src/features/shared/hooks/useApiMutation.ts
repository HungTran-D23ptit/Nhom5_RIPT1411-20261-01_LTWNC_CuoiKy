import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, getErrorStatus } from '../types/api';

export interface MutationError {
  status: number | null;
  message: string;
}

export interface UseApiMutationOptions<TBody, TResult> {
  onSuccess?: (result: TResult, body: TBody) => void;
  onError?: (error: MutationError, body: TBody) => void;
  /** Map BE status codes to friendlier, domain-specific messages. */
  messages?: Partial<Record<number, string>>;
}

export interface ApiMutationState<TBody, TResult> {
  mutate: (body: TBody) => Promise<TResult | undefined>;
  isPending: boolean;
  error: MutationError | null;
  data: TResult | null;
  reset: () => void;
}

/** Generic write hook: tracks pending/error state, normalises BE error bodies and ignores double submits. */
export function useApiMutation<TBody, TResult>(
  request: (body: TBody) => Promise<TResult>,
  options: UseApiMutationOptions<TBody, TResult> = {},
): ApiMutationState<TBody, TResult> {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<MutationError | null>(null);
  const [data, setData] = useState<TResult | null>(null);

  const requestRef = useRef(request);
  requestRef.current = request;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const mutate = useCallback(async (body: TBody): Promise<TResult | undefined> => {
    if (inFlight.current) return undefined;
    inFlight.current = true;
    setIsPending(true);
    setError(null);
    try {
      const result = await requestRef.current(body);
      if (mounted.current) setData(result);
      optionsRef.current.onSuccess?.(result, body);
      return result;
    } catch (err: unknown) {
      const status = getErrorStatus(err);
      const mapped = status !== null ? optionsRef.current.messages?.[status] : undefined;
      const normalized: MutationError = { status, message: mapped ?? getErrorMessage(err) };
      if (mounted.current) setError(normalized);
      optionsRef.current.onError?.(normalized, body);
      return undefined;
    } finally {
      inFlight.current = false;
      if (mounted.current) setIsPending(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setData(null);
  }, []);

  return { mutate, isPending, error, data, reset };
}
