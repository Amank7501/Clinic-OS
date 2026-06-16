'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { Shield, AlertTriangle, Clock, User } from 'lucide-react';
import { clsx } from 'clsx';

interface PlatformAuditEvent {
  id: string;
  event: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  actor: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

const SEVERITY_CONFIG = {
  CRITICAL: { color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500' },
  HIGH: { color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30', dot: 'bg-orange-500' },
  MEDIUM: { color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500' },
  LOW: { color: 'text-text-muted', bg: 'bg-surface-2 border-border', dot: 'bg-text-muted' },
};

export default function PlatformAuditExplorer() {
  // Platform-wide audit — super admin sees all clinics via /super-admin/audit
  const { data: events, isLoading } = useQuery({
    queryKey: ['platform', 'audit'],
    queryFn: () => api.get<PlatformAuditEvent[]>('/super-admin/audit'),
    refetchInterval: 30_000,
  });

  const criticalCount = events?.filter(e => e.severity === 'CRITICAL').length ?? 0;
  const highCount = events?.filter(e => e.severity === 'HIGH').length ?? 0;

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-20">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
          <Shield size={28} className="text-status-danger" /> Platform Audit Explorer
        </h1>
        <p className="body-sm text-text-muted mt-1">
          Read-only forensic timeline of all platform actions, entity mutations, and operational checkpoints.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Critical Events', value: criticalCount, color: 'text-red-400' },
          { label: 'High Priority', value: highCount, color: 'text-orange-400' },
          { label: 'Total Logged', value: events?.length ?? 0, color: 'text-text-primary' },
          { label: 'Live Polling', value: '30s', color: 'text-accent' },
        ].map(s => (
          <div key={s.label} className="glass-card p-4">
            <p className="text-[10px] uppercase tracking-wider text-text-muted">{s.label}</p>
            <p className={`text-2xl font-bold font-mono mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Event Timeline */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-border bg-surface-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-muted">Event Log</h2>
          <span className="text-[10px] text-text-muted font-mono">Auto-refreshes every 30s</span>
        </div>

        <div className="divide-y divide-border/50">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16 w-full rounded" />)}
            </div>
          ) : !events || events.length === 0 ? (
            <div className="p-16 text-center text-text-muted">
              <Shield size={48} className="mx-auto mb-4 opacity-20" />
              <p>No audit events recorded yet.</p>
            </div>
          ) : (
            events.map(event => {
              const cfg = SEVERITY_CONFIG[event.severity] ?? SEVERITY_CONFIG.LOW;
              return (
                <div key={event.id} className={clsx('p-4 flex items-start gap-4 hover:bg-surface-2 transition-colors border-l-4', cfg.bg)}>
                  <div className={clsx('w-2 h-2 rounded-full mt-1.5 shrink-0', cfg.dot)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-bold text-text-primary truncate">{event.event.replace(/_/g, ' ')}</span>
                      <span className={clsx('text-[10px] font-bold uppercase px-2 py-0.5 rounded border shrink-0', cfg.bg, cfg.color)}>
                        {event.severity}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1.5 text-xs text-text-muted">
                      <span className="flex items-center gap-1">
                        <User size={10} /> {event.actor}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={10} /> {new Date(event.timestamp).toLocaleString('en-IN', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        })}
                      </span>
                    </div>
                    {event.metadata && Object.keys(event.metadata).length > 0 && (
                      <pre className="mt-2 text-[10px] text-text-muted bg-surface-3 rounded p-2 overflow-x-auto font-mono">
                        {JSON.stringify(event.metadata, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
