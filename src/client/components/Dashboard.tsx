// src/client/components/Dashboard.tsx
import { useState, useEffect } from 'react';
import type { QueueCluster, DailyStats, ModStats } from '../../shared/api';
import { QueueView } from './QueueView';
import { TrendsView } from './TrendsView';
import { ModView } from './ModView';

type Tab = 'queue' | 'trends' | 'mods';

export function Dashboard() {
  const [tab, setTab] = useState<Tab>('queue');
  const [clusters, setClusters] = useState<QueueCluster[]>([]);
  const [dailyStats, setDailyStats] = useState<DailyStats[]>([]);
  const [modStats, setModStats] = useState<ModStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/dashboard');
      const data = await res.json();
      if (data.status === 'error') throw new Error(data.message);
      setClusters(data.clusters ?? []);
      setDailyStats(data.dailyStats ?? []);
      setModStats(data.modStats ?? []);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e) {
      setError('Failed to load dashboard data. Try refreshing.');
      console.error(e);
    }
    setLoading(false);
  }

  async function clearData() {
    setClearing(true);
    try {
      await fetch('/api/clear-data', { method: 'POST' });
      await loadData();
    } catch (e) {
      console.error(e);
    }
    setClearing(false);
  }

  const tabs: { key: Tab; label: string; count?: number }[] = [
    {
      key: 'queue',
      label: 'Queue',
      count: clusters.reduce((s, c) => s + c.count, 0),
    },
    { key: 'trends', label: 'Trends' },
    { key: 'mods', label: 'Mods', count: modStats.length },
  ];

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <div className="header-logo">ModMind</div>
        <div className="header-sub">Queue Intelligence</div>
        {lastUpdated && (
          <div className="header-badge">Updated {lastUpdated}</div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={`tab ${tab === t.key ? 'active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span style={{ marginLeft: 6, opacity: 0.8 }}>
                ({t.count})
              </span>
            )}
          </button>
        ))}
        <button
          className="tab"
          onClick={loadData}
          style={{ marginLeft: 'auto' }}
          disabled={loading}
        >
          {loading ? '…' : '↻ Refresh'}
        </button>
        <button
          className="tab"
          onClick={clearData}
          disabled={clearing}
          style={{ fontSize: 11, opacity: 0.5 }}
          title="Clear all stored data and start fresh"
        >
          {clearing ? '…' : '🗑 Clear'}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="loading">
          <div className="spinner" />
          <div>Loading dashboard…</div>
        </div>
      ) : error ? (
        <div className="empty-state">
          <div className="empty-icon">⚠</div>
          <div className="empty-title">Error</div>
          <div className="empty-sub">{error}</div>
          <button
            className="tab"
            onClick={loadData}
            style={{ marginTop: 16 }}
          >
            Try Again
          </button>
        </div>
      ) : (
        <>
          {tab === 'queue' && <QueueView clusters={clusters} />}
          {tab === 'trends' && <TrendsView stats={dailyStats} />}
          {tab === 'mods' && <ModView modStats={modStats} />}
        </>
      )}
    </div>
  );
}