'use client';

import { motion, useSpring, useTransform, useInView } from 'framer-motion';
import { useRef, useEffect } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { clsx } from 'clsx';

interface MetricBlockProps {
  label: string;
  value: number | string;
  unit?: string;
  delta?: number;        // percentage change
  deltaLabel?: string;
  icon?: React.ElementType;
  accentColor?: string;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const spring = useSpring(0, { stiffness: 60, damping: 15 });

  useEffect(() => {
    if (inView) spring.set(value);
  }, [inView, value, spring]);

  return (
    <motion.span ref={ref}>
      {useTransform(spring, (v) => Math.round(v).toLocaleString()) as any}
    </motion.span>
  );
}

export function MetricBlock({
  label,
  value,
  unit,
  delta,
  deltaLabel = 'vs last week',
  icon: Icon,
  accentColor = '#3b82f6',
  loading = false,
  size = 'md',
}: MetricBlockProps) {
  const sizeMap = {
    sm: { value: 'text-2xl', card: 'p-4' },
    md: { value: 'text-3xl', card: 'p-5' },
    lg: { value: 'text-4xl', card: 'p-6' },
  };

  if (loading) {
    return (
      <div className={clsx('glass-card', sizeMap[size].card)}>
        <div className="skeleton h-3 w-20 mb-3" />
        <div className="skeleton h-8 w-28 mb-2" />
        <div className="skeleton h-3 w-16" />
      </div>
    );
  }

  const deltaPositive = delta !== undefined && delta > 0;
  const deltaNegative = delta !== undefined && delta < 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={clsx('glass-card group hover:shadow-accent transition-shadow duration-200', sizeMap[size].card)}
    >
      {/* Label + icon row */}
      <div className="flex items-center justify-between mb-2">
        <p className="metric-label">{label}</p>
        {Icon && (
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: `${accentColor}18`, border: `1px solid ${accentColor}30` }}
          >
            <Icon size={15} style={{ color: accentColor }} />
          </div>
        )}
      </div>

      {/* Value */}
      <div className="flex items-end gap-1.5">
        <p className={clsx('font-bold tracking-tight text-text-primary', sizeMap[size].value)}>
          {typeof value === 'number' ? (
            <AnimatedNumber value={value} />
          ) : (
            value
          )}
        </p>
        {unit && <span className="text-sm text-text-muted mb-1">{unit}</span>}
      </div>

      {/* Delta */}
      {delta !== undefined && (
        <div className={clsx(
          'flex items-center gap-1 mt-2 text-xs font-medium',
          deltaPositive && 'text-status-success',
          deltaNegative && 'text-status-danger',
          !deltaPositive && !deltaNegative && 'text-text-muted'
        )}>
          {deltaPositive ? <TrendingUp size={11} /> : deltaNegative ? <TrendingDown size={11} /> : <Minus size={11} />}
          <span>{Math.abs(delta)}%</span>
          <span className="text-text-muted font-normal">{deltaLabel}</span>
        </div>
      )}
    </motion.div>
  );
}
