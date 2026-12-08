import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useVirtualList } from './useVirtualList';

describe('useVirtualList', () => {
  it('renders only a small window of rows for a 500-item list and updates on scroll', () => {
    const items = Array.from({ length: 500 }, (_, idx) => ({ id: `task-${idx + 1}` }));
    const { result } = renderHook(() =>
      useVirtualList({
        items,
        itemHeight: 50,
        overscan: 5,
        defaultViewportHeight: 500,
      }),
    );

    expect(result.current.totalHeight).toBe(25000);
    expect(result.current.startIndex).toBe(0);
    expect(result.current.endIndex).toBe(15);
    expect(result.current.visibleItems).toHaveLength(15);
    expect(result.current.topPadding).toBe(0);
    expect(result.current.bottomPadding).toBe((500 - 15) * 50);

    act(() => {
      result.current.onScroll({
        currentTarget: { scrollTop: 5000 },
      } as React.UIEvent<HTMLDivElement>);
    });

    expect(result.current.startIndex).toBe(95);
    expect(result.current.endIndex).toBe(115);
    expect(result.current.visibleItems).toHaveLength(20);
    expect(result.current.visibleItems[0]?.item.id).toBe('task-96');
    expect(result.current.topPadding).toBe(95 * 50);
    expect(result.current.bottomPadding).toBe((500 - 115) * 50);
  });
});

