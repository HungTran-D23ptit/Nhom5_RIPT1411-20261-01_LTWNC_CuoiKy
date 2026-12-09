import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface VirtualListOptions<T> {
  items: T[];
  itemHeight?: number;
  overscan?: number;
  defaultViewportHeight?: number;
}

export function useVirtualList<T>({
  items,
  itemHeight = 52,
  overscan = 10,
  defaultViewportHeight = 600,
}: VirtualListOptions<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(defaultViewportHeight);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientHeight > 0) setViewportHeight(el.clientHeight);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop);
  }, []);

  const totalCount = items.length;
  const totalHeight = totalCount * itemHeight;

  const { startIndex, endIndex, topPadding, bottomPadding, visibleItems } = useMemo(() => {
    if (totalCount === 0) {
      return {
        startIndex: 0,
        endIndex: 0,
        topPadding: 0,
        bottomPadding: 0,
        visibleItems: [] as Array<{ item: T; index: number }>,
      };
    }
    const effectiveHeight = viewportHeight > 0 ? viewportHeight : defaultViewportHeight;
    const rawStart = Math.floor(scrollTop / itemHeight);
    const visibleCount = Math.ceil(effectiveHeight / itemHeight);
    const start = Math.max(0, rawStart - overscan);
    const end = Math.min(totalCount, rawStart + visibleCount + overscan);
    const slice: Array<{ item: T; index: number }> = [];
    for (let i = start; i < end; i++) {
      slice.push({ item: items[i], index: i });
    }
    return {
      startIndex: start,
      endIndex: end,
      topPadding: start * itemHeight,
      bottomPadding: Math.max(0, (totalCount - end) * itemHeight),
      visibleItems: slice,
    };
  }, [defaultViewportHeight, itemHeight, items, overscan, scrollTop, totalCount, viewportHeight]);

  return {
    containerRef,
    onScroll,
    startIndex,
    endIndex,
    topPadding,
    bottomPadding,
    totalHeight,
    visibleItems,
  };
}

