/** Placeholder laid out like the real dashboard, so content lands in place. */
export default function DashboardSkeleton() {
  return (
    <div className="dashboard-page" role="status">
      <span className="sr-only">Preparing your sales overview…</span>
      <div className="skeleton-heading" aria-hidden="true"><span className="skeleton" /><span className="skeleton" /></div>
      <div className="signal-strip skeleton-strip" aria-hidden="true"><span className="skeleton" /><span className="skeleton" /></div>
      <div className="summary-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <div className="dashboard-card metric-card skeleton-tile" key={i}><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>)}
      </div>
      <div className="dashboard-primary-grid" aria-hidden="true">
        <div className="dashboard-card skeleton-panel">
          <span className="skeleton skeleton-title" />
          <div className="revenue-chart-skeleton"><span /><span /><span /><span /><span /><i /></div>
        </div>
        <div className="dashboard-card skeleton-panel"><span className="skeleton skeleton-title" /><SkeletonLines count={3} /></div>
      </div>
    </div>
  );
}

export function SkeletonLines({ count }: { count: number }) {
  return <div className="skeleton-lines" aria-hidden="true">{Array.from({ length: count }, (_, i) => <span className="skeleton" key={i} />)}</div>;
}
