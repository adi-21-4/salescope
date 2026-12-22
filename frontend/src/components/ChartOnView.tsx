import { useEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  /** Space held for the chart so the page doesn't jump when it appears. */
  minHeight: number;
  children: ReactNode;
}

/** Mounts a chart when it scrolls into view, so its entrance is actually seen. */
export default function ChartOnView({ minHeight, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setIsVisible(true);
      observer.disconnect();
    }, { threshold: 0.15 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref} style={{ minHeight }}>{isVisible && <div className="chart-on-view">{children}</div>}</div>;
}
