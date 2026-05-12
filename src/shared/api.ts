// src/shared/api.ts
// All types shared between client (React UI) and server (Devvit backend)

export type ViolationType =
  | 'spam'
  | 'harassment'
  | 'ban_evasion'
  | 'misinformation'
  | 'self_promotion'
  | 'rule_violation'
  | 'other';

export type Severity = 'low' | 'medium' | 'high';

export type ModActionType =
  | 'removed'
  | 'approved'
  | 'banned'
  | 'warned'
  | 'ignored';

export interface Classification {
  violationType: ViolationType;
  severity: Severity;
  confidence: number;
  matchedSignals: string[];
}

export interface ModAction {
  postId: string;
  postTitle: string;
  contentHash: string;
  action: ModActionType;
  violationType: ViolationType;
  ruleNumber?: number;
  modUsername: string;
  subredditId: string;
  timestamp: number;
}

export interface QueueCluster {
  violationType: ViolationType;
  severity: Severity;
  count: number;
  postIds: string[];
  latestTimestamp: number;
}

export interface DailyStats {
  date: string;
  totalReports: number;
  byType: Record<ViolationType, number>;
  actionsLogged: number;
}

export interface ModStats {
  modUsername: string;
  actionsThisWeek: number;
  removalCount: number;
  approvalCount: number;
  banCount: number;
}

// Messages sent from server -> client (React UI)
export type ServerMessage =
  | { type: 'init'; clusters: QueueCluster[]; dailyStats: DailyStats[]; modStats: ModStats[] }
  | { type: 'clustersUpdated'; clusters: QueueCluster[] }
  | { type: 'error'; message: string };

// Messages sent from client -> server
export type ClientMessage =
  | { type: 'getDashboardData' }
  | { type: 'acknowledgeCluster'; violationType: ViolationType };

// Utility: human-readable violation label
export function violationLabel(v: ViolationType): string {
  const map: Record<ViolationType, string> = {
    spam: 'Spam',
    harassment: 'Harassment',
    ban_evasion: 'Ban Evasion',
    misinformation: 'Misinformation',
    self_promotion: 'Self-Promotion',
    rule_violation: 'Rule Violation',
    other: 'Other',
  };
  return map[v] ?? 'Unknown';
}

// Utility: time ago string
export function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
