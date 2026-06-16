'use client';

import { clsx } from 'clsx';

interface SkeletonProps {
  className?: string;
  lines?: number;
  height?: string;
}

export function Skeleton({ className, height = 'h-4' }: SkeletonProps) {
  return <div className={clsx('skeleton', height, className)} />;
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={clsx('glass-card p-5 space-y-3', className)}>
      <Skeleton height="h-3" className="w-20" />
      <Skeleton height="h-8" className="w-32" />
      <Skeleton height="h-3" className="w-16" />
    </div>
  );
}

export function SkeletonRow({ cols = 4 }: { cols?: number }) {
  return (
    <div className="flex items-center gap-4 py-3 border-b border-border">
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton key={i} className={clsx('flex-1', i === 0 && 'w-8 h-8 rounded-full flex-none')} height="h-4" />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-0">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonRow key={i} cols={cols} />
      ))}
    </div>
  );
}

export function SkeletonMetricGrid({ count = 4 }: { count?: number }) {
  return (
    <div className={clsx('grid gap-4', `grid-cols-${Math.min(count, 4)}`)}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}
