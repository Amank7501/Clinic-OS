'use client';

import { clsx } from 'clsx';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'muted' | 'purple';
type QueueVariant = 'pending' | 'active' | 'done' | 'failed' | 'skipped';

interface StatusBadgeProps {
  variant: BadgeVariant;
  label: string;
  dot?: boolean;
  size?: 'sm' | 'md';
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  success: 'bg-status-success-bg text-status-success border-status-success/20',
  warning: 'bg-status-warning-bg text-status-warning border-status-warning/20',
  danger: 'bg-status-danger-bg text-status-danger border-status-danger/20',
  info: 'bg-status-info-bg text-status-info border-status-info/20',
  muted: 'bg-surface-3 text-text-muted border-border',
  purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
};

const DOT_STYLES: Record<BadgeVariant, string> = {
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  info: 'bg-status-info',
  muted: 'bg-text-muted',
  purple: 'bg-purple-400',
};

export function StatusBadge({ variant, label, dot = false, size = 'md' }: StatusBadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold uppercase tracking-wide',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs',
        VARIANT_STYLES[variant]
      )}
    >
      {dot && (
        <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', DOT_STYLES[variant])} />
      )}
      {label}
    </span>
  );
}

// ─── Audit Risk Badge ─────────────────────────────────────────

type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

const RISK_MAP: Record<RiskLevel, BadgeVariant> = {
  CRITICAL: 'danger',
  HIGH: 'warning',
  MEDIUM: 'purple',
  LOW: 'info',
  INFO: 'muted',
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <StatusBadge variant={RISK_MAP[level]} label={level} dot />;
}

// ─── Queue State Chip ─────────────────────────────────────────

const QUEUE_STYLES: Record<QueueVariant, string> = {
  pending: 'queue-chip-pending',
  active: 'queue-chip-active',
  done: 'queue-chip-done',
  failed: 'queue-chip-failed',
  skipped: 'bg-surface-3 text-text-muted border-border queue-chip',
};

const QUEUE_LABELS: Record<QueueVariant, string> = {
  pending: 'Waiting',
  active: 'In Progress',
  done: 'Complete',
  failed: 'Failed',
  skipped: 'Skipped',
};

export function QueueChip({ state }: { state: QueueVariant }) {
  return (
    <span className={clsx('queue-chip', QUEUE_STYLES[state])}>
      <span className={clsx(
        'w-1.5 h-1.5 rounded-full',
        state === 'pending' && 'bg-status-warning animate-pulse-dot',
        state === 'active' && 'bg-status-info animate-pulse',
        state === 'done' && 'bg-status-success',
        state === 'failed' && 'bg-status-danger',
        state === 'skipped' && 'bg-text-muted',
      )} />
      {QUEUE_LABELS[state]}
    </span>
  );
}
