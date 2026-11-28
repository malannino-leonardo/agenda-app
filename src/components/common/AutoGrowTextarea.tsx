import React, { forwardRef, useCallback, useLayoutEffect, useRef } from 'react';

type AutoGrowTextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Tallest the box gets before it scrolls internally (any CSS length) */
  maxHeight?: string;
};

/**
 * Textarea that always fits its text: it resizes when the value changes (typing, pasting,
 * clearing or being filled programmatically) and when its width changes (rotation, drawers,
 * modal animations), so wrapped lines are never clipped.
 */
export const AutoGrowTextarea = forwardRef<HTMLTextAreaElement, AutoGrowTextareaProps>(
  ({ maxHeight = '40vh', style, className = '', value, rows = 1, ...rest }, forwardedRef) => {
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    const setRefs = useCallback(
      (el: HTMLTextAreaElement | null) => {
        innerRef.current = el;
        if (typeof forwardedRef === 'function') forwardedRef(el);
        else if (forwardedRef) forwardedRef.current = el;
      },
      [forwardedRef]
    );

    const resize = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = 'auto';
      // scrollHeight excludes borders, which box-sizing: border-box needs added back
      const borders = el.offsetHeight - el.clientHeight;
      el.style.height = `${el.scrollHeight + borders}px`;
    }, []);

    useLayoutEffect(resize, [value, resize]);

    useLayoutEffect(() => {
      const el = innerRef.current;
      if (!el || typeof ResizeObserver === 'undefined') return;
      let lastWidth = el.clientWidth;
      const observer = new ResizeObserver(() => {
        if (el.clientWidth !== lastWidth) {
          lastWidth = el.clientWidth;
          resize();
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, [resize]);

    return (
      <textarea
        {...rest}
        ref={setRefs}
        rows={rows}
        value={value}
        className={`${className} resize-none overflow-y-auto`}
        style={{ ...style, maxHeight }}
      />
    );
  }
);
AutoGrowTextarea.displayName = 'AutoGrowTextarea';
