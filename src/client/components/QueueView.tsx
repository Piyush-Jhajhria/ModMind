// src/client/components/QueueView.tsx
import type { QueueCluster } from '../../shared/api';
import { violationLabel, timeAgo } from '../../shared/api';

interface Props {
  clusters: QueueCluster[];
}

export function QueueView({ clusters }: Props) {
  if (clusters.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">✓</div>
        <div className="empty-title">Queue is clear</div>
        <div className="empty-sub">No active report clusters right now</div>
      </div>
    );
  }

  const total = clusters.reduce((s, c) => s + c.count, 0);

  return (
    <div>
      <p style={{ fontSize: 13, color: '#666', marginBottom: 14 }}>
        {total} total report{total !== 1 ? 's' : ''} across {clusters.length} categor{clusters.length !== 1 ? 'ies' : 'y'}
      </p>

      {clusters.map((cluster) => (
        <div className="cluster-card" key={cluster.violationType}>
          <div className={`severity-bar severity-${cluster.severity}`} />

          <div className="cluster-info">
            <div className="cluster-type">
              {violationLabel(cluster.violationType)}
              <span className={`severity-tag tag-${cluster.severity}`}>
                {cluster.severity.toUpperCase()}
              </span>
            </div>
            <div className="cluster-meta">
              {cluster.count} report{cluster.count !== 1 ? 's' : ''} · last {timeAgo(cluster.latestTimestamp)}
            </div>
          </div>

          <div className="cluster-count">{cluster.count}</div>
        </div>
      ))}

      <div className="info-note">
        Use <strong>ModMind: Log Action</strong> on any post to record decisions and train the classifier.
      </div>
    </div>
  );
}