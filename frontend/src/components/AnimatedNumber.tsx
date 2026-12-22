import { useEffect, useRef, useState } from "react";

const DURATION_MS = 750;

function shouldSkipAnimation() {
  return document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Props {
  value: number;
  format: (value: number) => string;
}

/** Counts up to `value`. Screen readers only ever get the final figure. */
export default function AnimatedNumber({ value, format }: Props) {
  const [shown, setShown] = useState(() => (shouldSkipAnimation() ? value : 0));
  const current = useRef(shown);

  useEffect(() => {
    const show = (next: number) => { current.current = next; setShown(next); };
    if (shouldSkipAnimation()) { show(value); return; }

    const from = current.current;
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(function tick(now) {
      startedAt ??= now;
      const progress = Math.min((now - startedAt) / DURATION_MS, 1);
      show(progress === 1 ? value : from + (value - from) * (1 - (1 - progress) ** 4));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <><span aria-hidden="true">{format(shown)}</span><span className="sr-only">{format(value)}</span></>;
}
