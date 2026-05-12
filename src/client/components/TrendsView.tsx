// src/client/components/TrendsView.tsx
import type { DailyStats, ViolationType } from '../../shared/api';
import { violationLabel } from '../../shared/api';

interface Props {
  stats: DailyStats[];
}

export function TrendsView({ stats }: Props) {
  if (stats.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">📊</div>
        <div className="empty-title">No trend data yet</div>
        <div className="empty-sub">Check back after reports come in</div>
      </div>
    );
  }

  const maxReports = Math.max(...stats.map(s => s.totalReports), 1);

  // Aggregate violation totals across all days
  const typeTotals: Record<string, number> = {};
  for (const day of stats) {
    for (const [type, count] of Object.entries(day.byType)) {
      typeTotals[type] = (typeTotals[type] ?? 0) + count;
    }
  }

  const topTypes = Object.entries(typeTotals)
    .filter(([, c]) => c > 0)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const maxTypeCount = Math.max(...topTypes.map(([, c]) => c), 1);

  return (
    <div>
      {/* Bar chart */}
      <div className="trends-section">
        <div className="section-title">Daily Reports — Last 7 Days</div>
        <div className="bar-chart">
          {stats.map((day) => {
            const heightPct = Math.max(4, (day.totalReports / maxReports) * 100);
            const label = day.date.slice(5); // MM-DD
            return (
              <div className="bar-col" key={day.date}>
                <div className="bar-value">{day.totalReports > 0 ? day.totalReports : ''}</div>
                <div
                  className="bar-fill"
                  style={{ height: `${heightPct}%` }}
                />
                <div className="bar-label">{label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Type breakdown */}
      <div className="trends-section">
        <div className="section-title">Top Violation Types This Week</div>
        <div className="type-list">
          {topTypes.map(([type, count]) => (
            <div className="type-row" key={type}>
              <div className="type-name">{violationLabel(type as ViolationType)}</div>
              <div className="type-bar-wrap">
                <div
                  className="type-bar-fill"
                  style={{ width: `${(count / maxTypeCount) * 100}%` }}
                />
              </div>
              <div className="type-count">{count}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}