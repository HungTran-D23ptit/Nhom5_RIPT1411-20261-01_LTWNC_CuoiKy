import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Paginated, PageParams } from '../types/api';
import { useApiMutation } from './useApiMutation';
import { usePaginatedQuery } from './usePaginatedQuery';

type Params = { status?: string };
const pageOf = (page: number, total = 45): Paginated<number> => ({
  items: [page * 10],
  meta: { total, page, limit: 20, totalPages: Math.ceil(total / 20) },
});

describe('usePaginatedQuery', () => {
  it('loads, paginates and resets to page 1 when params change', async () => {
    const fetcher = vi.fn((params: Params & PageParams) => Promise.resolve(pageOf(params.page)));
    const { result, rerender } = renderHook(({ status }) => usePaginatedQuery<number, Params>(fetcher, { params: { status } }), {
      initialProps: { status: 'A' },
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items).toEqual([10]);
    expect(result.current.meta.totalPages).toBe(3);

    act(() => result.current.setPage(2));
    await waitFor(() => expect(result.current.items).toEqual([20]));
    expect(fetcher).toHaveBeenLastCalledWith({ status: 'A', page: 2, limit: 20 }, expect.any(AbortSignal));

    rerender({ status: 'B' });
    await waitFor(() => expect(result.current.items).toEqual([10]));
    expect(result.current.page).toBe(1);
    expect(fetcher).toHaveBeenLastCalledWith({ status: 'B', page: 1, limit: 20 }, expect.any(AbortSignal));
  });

  it('exposes the BE error message and recovers on refetch', async () => {
    const fetcher = vi
      .fn<(params: Params & PageParams) => Promise<Paginated<number>>>()
      .mockRejectedValueOnce({ statusCode: 403, message: 'Forbidden project' })
      .mockResolvedValueOnce({ items: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    const { result } = renderHook(() => usePaginatedQuery<number, Params>(fetcher, { params: {} }));

    await waitFor(() => expect(result.current.error).toBe('Forbidden project'));
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.isEmpty).toBe(true));
    expect(result.current.error).toBeNull();
  });

  it('does not fetch while disabled', () => {
    const fetcher = vi.fn(() => Promise.resolve(pageOf(1)));
    const { result } = renderHook(() => usePaginatedQuery<number, Params>(fetcher, { params: {}, enabled: false }));
    expect(fetcher).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });
});

describe('useApiMutation', () => {
  it('maps BE status codes to domain messages and calls onError', async () => {
    const onError = vi.fn();
    const request = vi.fn<(body: string) => Promise<string>>(() => Promise.reject({ statusCode: 409, message: 'raw conflict' }));
    const { result } = renderHook(() =>
      useApiMutation<string, string>(request, { messages: { 409: 'Đã được xử lý' }, onError }),
    );

    let returned: string | undefined = 'unset';
    await act(async () => {
      returned = await result.current.mutate('x');
    });
    expect(returned).toBeUndefined();
    expect(result.current.error).toEqual({ status: 409, message: 'Đã được xử lý' });
    expect(onError).toHaveBeenCalledWith({ status: 409, message: 'Đã được xử lý' }, 'x');
  });

  it('ignores a second submit while the first is in flight', async () => {
    let resolve: (value: string) => void = () => undefined;
    const request = vi.fn(() => new Promise<string>((r) => (resolve = r)));
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useApiMutation<void, string>(request, { onSuccess }));

    let first: Promise<string | undefined> = Promise.resolve(undefined);
    act(() => {
      first = result.current.mutate();
      void result.current.mutate();
    });
    expect(request).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.isPending).toBe(true));
    await act(async () => {
      resolve('done');
      await first;
    });
    expect(result.current.data).toBe('done');
    expect(result.current.isPending).toBe(false);
    expect(onSuccess).toHaveBeenCalledWith('done', undefined);
  });
});
