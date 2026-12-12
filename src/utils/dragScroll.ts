import { useCallback, useEffect, useRef, useState } from 'react';

interface DragScrollOptions {
  /** Minimum mouse movement in pixels before drag scrolling engages and suppresses clicks. */
  dragThresholdPx?: number;
}

/**
 * Enables native-feeling mouse click-hold-and-drag horizontal scrolling on desktop/laptop
 * without altering mobile/tablet touch scrolling or breaking normal button clicks.
 */
export function useDragToScroll<T extends HTMLElement = HTMLDivElement>(
  options?: DragScrollOptions
) {
  const dragThresholdPx = options?.dragThresholdPx ?? 6;
  const scrollRef = useRef<T | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const stateRef = useRef<{
    active: boolean;
    dragged: boolean;
    startX: number;
    startScrollLeft: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    suppressClickUntil: number;
    momentumRaf: number | null;
  }>({
    active: false,
    dragged: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    suppressClickUntil: 0,
    momentumRaf: null,
  });

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  const cancelMomentum = useCallback(() => {
    const raf = stateRef.current.momentumRaf;
    if (raf !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(raf);
      stateRef.current.momentumRaf = null;
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollEdges();
    const onScroll = () => updateScrollEdges();
    el.addEventListener('scroll', onScroll, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateScrollEdges());
      ro.observe(el);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', updateScrollEdges);
    }

    let mo: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(() => updateScrollEdges());
      mo.observe(el, { childList: true });
    }

    return () => {
      cancelMomentum();
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
      mo?.disconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', updateScrollEdges);
      }
    };
  }, [cancelMomentum, updateScrollEdges]);

  const stopDrag = useCallback(() => {
    const st = stateRef.current;
    if (!st.active) return;

    const el = scrollRef.current;
    const hadDragged = st.dragged;
    const velocity = st.velocityX;

    st.active = false;
    st.dragged = false;
    setIsDragging(false);

    if (hadDragged) {
      // Suppress the immediate synthetic click fired right after mouseup
      st.suppressClickUntil = Date.now() + 120;

      // Subtle momentum glide on release for desktop mouse drags
      if (el && Math.abs(velocity) > 0.15 && typeof window !== 'undefined') {
        let v = Math.max(-2.4, Math.min(2.4, velocity));
        let prevTime = performance.now();
        const step = (now: number) => {
          const dt = Math.min(32, Math.max(8, now - prevTime));
          prevTime = now;
          if (!scrollRef.current || Math.abs(v) < 0.04) {
            stateRef.current.momentumRaf = null;
            return;
          }
          scrollRef.current.scrollLeft -= v * dt;
          v *= Math.pow(0.92, dt / 16);
          stateRef.current.momentumRaf = window.requestAnimationFrame(step);
        };
        st.momentumRaf = window.requestAnimationFrame(step);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      const st = stateRef.current;
      const el = scrollRef.current;
      if (!st.active || !el) return;

      const dxTotal = e.clientX - st.startX;
      if (!st.dragged && Math.abs(dxTotal) > dragThresholdPx) {
        st.dragged = true;
        setIsDragging(true);
      }

      if (st.dragged) {
        e.preventDefault();
        const now = performance.now();
        const dt = Math.max(1, now - st.lastTime);
        st.velocityX = (e.clientX - st.lastX) / dt;
        st.lastX = e.clientX;
        st.lastTime = now;

        el.scrollLeft = st.startScrollLeft - dxTotal;
        updateScrollEdges();
      }
    };

    const handleWindowMouseUp = () => {
      stopDrag();
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('blur', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('blur', handleWindowMouseUp);
    };
  }, [dragThresholdPx, stopDrag, updateScrollEdges]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent<T>) => {
      // Primary mouse button only; leave touch/trackpad native swipe untouched
      if (e.button !== 0) return;
      const el = scrollRef.current;
      if (!el || el.scrollWidth <= el.clientWidth + 2) return;

      cancelMomentum();
      const st = stateRef.current;
      st.active = true;
      st.dragged = false;
      st.startX = e.clientX;
      st.lastX = e.clientX;
      st.lastTime = performance.now();
      st.velocityX = 0;
      st.startScrollLeft = el.scrollLeft;
    },
    [cancelMomentum]
  );

  const onClickCapture = useCallback((e: React.MouseEvent<T>) => {
    if (Date.now() < stateRef.current.suppressClickUntil || stateRef.current.dragged) {
      e.preventDefault();
      e.stopPropagation();
      stateRef.current.suppressClickUntil = 0;
      stateRef.current.dragged = false;
    }
  }, []);

  const onDragStart = useCallback((e: React.DragEvent<T>) => {
    e.preventDefault();
  }, []);

  const scrollByAmount = useCallback((deltaX: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: deltaX, behavior: 'smooth' });
  }, []);

  return {
    scrollRef,
    isDragging,
    canScrollLeft,
    canScrollRight,
    scrollByAmount,
    refreshScrollEdges: updateScrollEdges,
    dragHandlers: {
      onMouseDown,
      onClickCapture,
      onDragStart,
    },
  };
}
