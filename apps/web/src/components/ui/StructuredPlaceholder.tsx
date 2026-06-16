'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight, Clock, Zap, MapPin } from 'lucide-react';

interface OperationalPath {
  label: string;
  href: string;
}

interface Props {
  /** Pre-rendered icon element */
  icon: React.ReactNode;
  /** Module name shown as heading */
  moduleName: string;
  /** Short tagline beneath the heading */
  tagline: string;
  /** What this module will do when fully built */
  purpose: string;
  /** Where the current live workflow lives */
  currentPaths: OperationalPath[];
  /** High-level description of Phase 2 scope */
  futureIntent: string;
  /** Optional phase label override */
  phaseLabel?: string;
  /** Accent colour class (Tailwind bg-* / text-*) */
  accentColor?: 'blue' | 'violet' | 'emerald' | 'amber' | 'rose';
}

const ACCENT: Record<string, { ring: string; icon: string; badge: string; glow: string }> = {
  blue: {
    ring: 'border-blue-500/25',
    icon: 'bg-blue-500/10 text-blue-400',
    badge: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    glow: 'shadow-[0_0_60px_-12px_rgba(59,130,246,0.25)]',
  },
  violet: {
    ring: 'border-violet-500/25',
    icon: 'bg-violet-500/10 text-violet-400',
    badge: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
    glow: 'shadow-[0_0_60px_-12px_rgba(139,92,246,0.25)]',
  },
  emerald: {
    ring: 'border-emerald-500/25',
    icon: 'bg-emerald-500/10 text-emerald-400',
    badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    glow: 'shadow-[0_0_60px_-12px_rgba(16,185,129,0.25)]',
  },
  amber: {
    ring: 'border-amber-500/25',
    icon: 'bg-amber-500/10 text-amber-400',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    glow: 'shadow-[0_0_60px_-12px_rgba(245,158,11,0.25)]',
  },
  rose: {
    ring: 'border-rose-500/25',
    icon: 'bg-rose-500/10 text-rose-400',
    badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    glow: 'shadow-[0_0_60px_-12px_rgba(244,63,94,0.25)]',
  },
};

export function StructuredPlaceholder({
  icon,
  moduleName,
  tagline,
  purpose,
  currentPaths,
  futureIntent,
  phaseLabel = 'Phase 2',
  accentColor = 'blue',
}: Props) {
  const accent = ACCENT[accentColor] ?? ACCENT.blue;

  return (
    <div className="min-h-[calc(100vh-120px)] flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
        className="w-full max-w-2xl"
      >
        {/* Card */}
        <div
          className={`rounded-2xl border bg-[#0e1016] p-8 md:p-10 ${accent.ring} ${accent.glow}`}
          style={{ background: 'linear-gradient(145deg, #111318 0%, #0c0d11 100%)' }}
        >
          {/* Phase badge */}
          <div className="flex items-center justify-between mb-8">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${accent.badge}`}
            >
              <Clock size={10} />
              {phaseLabel} · Planned Module
            </span>
            <span className="text-[11px] text-white/25 font-mono">ROUTE RESERVED</span>
          </div>

          {/* Icon + heading */}
          <div className="flex items-start gap-5 mb-8">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${accent.ring} ${accent.icon}`}>
              {icon}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white leading-tight">{moduleName}</h1>
              <p className="text-sm text-white/40 mt-1">{tagline}</p>
            </div>
          </div>

          {/* Divider */}
          <div className="h-px bg-white/[0.06] mb-8" />

          {/* Three information panels */}
          <div className="flex flex-col gap-5">
            {/* Purpose */}
            <InfoPanel
              icon={<Zap size={14} className="text-white/40" />}
              label="Module Purpose"
              content={purpose}
            />

            {/* Current operational paths */}
            <InfoPanel
              icon={<MapPin size={14} className="text-white/40" />}
              label="Current Operational Path"
              content={null}
            >
              <div className="flex flex-col gap-2 mt-2">
                {currentPaths.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors group"
                  >
                    <ArrowRight
                      size={13}
                      className="text-white/25 group-hover:text-white/50 transition-colors shrink-0"
                    />
                    <span className="font-medium">{p.label}</span>
                    <span className="text-white/25 font-mono text-xs">{p.href}</span>
                  </Link>
                ))}
              </div>
            </InfoPanel>

            {/* Future intent */}
            <InfoPanel
              icon={<Clock size={14} className="text-white/40" />}
              label="Implementation Intent"
              content={futureIntent}
            />
          </div>

          {/* Footer note */}
          <div className="mt-8 pt-6 border-t border-white/[0.06] text-center">
            <p className="text-[12px] text-white/25 leading-relaxed">
              This route is intentionally reserved as part of the Clinic OS product architecture.
              <br />
              It will be implemented in a future release cycle without requiring navigation changes.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ─── Helper ─────────────────────────────────────────────────────────── */

function InfoPanel({
  icon,
  label,
  content,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  content: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-5 py-4">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-widest text-white/30">
          {label}
        </span>
      </div>
      {content && <p className="text-sm text-white/55 leading-relaxed">{content}</p>}
      {children}
    </div>
  );
}
