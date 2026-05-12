// src/client/components/ModView.tsx
import type { ModStats } from '../../shared/api';

interface Props {
  modStats: ModStats[];
}

export function ModView({ modStats }: Props) {
  if (modStats.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">👥</div>
        <div className="empty-title">No actions logged yet</div>
        <div className="empty-sub">
          Mod workload appears here after mods use the Log Action menu
        </div>
      </div>
    );
  }

  const maxActions = Math.max(...modStats.map(m => m.actionsThisWeek), 1);

  return (
    <div>
      <div className="section-title" style={{ marginBottom: 16 }}>
        Mod Workload — This Week
      </div>

      {modStats.map((mod) => {
        const widthPct = Math.max(4, (mod.actionsThisWeek / maxActions) * 100);
        return (
          <div key={mod.modUsername}>
            <div className="mod-row">
              <div className="mod-name">u/{mod.modUsername}</div>
              <div className="mod-bar-wrap">
                <div className="mod-bar-fill" style={{ width: `${widthPct}%` }} />
              </div>
              <div className="mod-count">{mod.actionsThisWeek}</div>
            </div>
            <div className="mod-breakdown">
              <span>🗑 {mod.removalCount} removed</span>
              <span>✓ {mod.approvalCount} approved</span>
              <span>🔨 {mod.banCount} banned</span>
            </div>
          </div>
        );
      })}

      <div className="info-note" style={{ marginTop: 20 }}>
        Actions are tracked when mods use <strong>ModMind: Log Action</strong> on posts. Stats reset weekly.
      </div>
    </div>
  );
}