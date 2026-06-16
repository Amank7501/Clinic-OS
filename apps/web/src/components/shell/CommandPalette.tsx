'use client';

import { useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Command, Search, LayoutDashboard, Users, Calendar, Activity } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useRouter } from 'next/navigation';
import { useCurrentRole } from '@/hooks/useCurrentRole';

interface CommandItem {
  id: string;
  label: string;
  href: string;
  icon: React.ElementType;
  group: string;
}

const ROLE_DASHBOARD: Record<string, string> = {
  SUPER_ADMIN: '/super-admin',
  CLINIC_OWNER: '/owner/dashboard',
  RECEPTIONIST: '/receptionist/dashboard',
  DOCTOR: '/doctor/dashboard',
  PATIENT: '/patient/dashboard',
};

const ROLE_ITEMS: Record<string, CommandItem[]> = {
  RECEPTIONIST: [
    { id: 'patients', label: 'View Patients', href: '/receptionist/patients', icon: Users, group: 'Navigation' },
    { id: 'appointments', label: 'Appointments', href: '/receptionist/appointments', icon: Calendar, group: 'Navigation' },
    { id: 'queue', label: 'Queue Monitor', href: '/receptionist/queue', icon: Activity, group: 'Navigation' },
    { id: 'billing', label: 'Billing', href: '/receptionist/billing', icon: Activity, group: 'Navigation' },
    { id: 'recovery', label: 'Recovery Center', href: '/receptionist/recovery', icon: Activity, group: 'Navigation' },
  ],
  DOCTOR: [
    { id: 'queue', label: 'My Queue', href: '/doctor/dashboard', icon: Activity, group: 'Navigation' },
  ],
  CLINIC_OWNER: [
    { id: 'owner-dashboard', label: 'Business Overview', href: '/owner/dashboard', icon: LayoutDashboard, group: 'Navigation' },
    { id: 'governance', label: 'Governance & Staff', href: '/owner/governance', icon: Users, group: 'Navigation' },
  ],
  SUPER_ADMIN: [
    { id: 'super-admin', label: 'Platform Console', href: '/super-admin', icon: LayoutDashboard, group: 'Navigation' },
  ],
};

export function CommandPalette() {
  const { commandPaletteOpen, closeCommandPalette } = useUIStore();
  const router = useRouter();
  const { role } = useCurrentRole();

  const dashboardHref = (role && ROLE_DASHBOARD[role]) || '/';
  const roleItems = (role && ROLE_ITEMS[role]) || [];
  const allItems: CommandItem[] = [
    { id: 'dashboard', label: 'Go to Dashboard', href: dashboardHref, icon: LayoutDashboard, group: 'Navigation' },
    ...roleItems,
  ];

  // ⌘K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const { commandPaletteOpen, openCommandPalette, closeCommandPalette } = useUIStore.getState();
        commandPaletteOpen ? closeCommandPalette() : openCommandPalette();
      }
      if (e.key === 'Escape') closeCommandPalette();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [closeCommandPalette]);

  const navigate = useCallback((href: string) => {
    router.push(href);
    closeCommandPalette();
  }, [router, closeCommandPalette]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCommandPalette}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.15, ease: [0.4, 0, 0.2, 1] }}
            className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-xl glass-card z-50 overflow-hidden"
          >
            {/* Search input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
              <Search size={16} className="text-text-muted shrink-0" />
              <input
                autoFocus
                type="text"
                placeholder="Search commands, patients, appointments..."
                className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              <kbd className="text-[10px] text-text-muted border border-border rounded px-1.5 py-0.5">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-80 overflow-y-auto py-2">
              <p className="px-4 py-1 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                Navigation
              </p>
              {allItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.href)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-surface-3 transition-colors text-left group"
                  >
                    <div className="w-7 h-7 rounded-md bg-surface-3 border border-border flex items-center justify-center shrink-0 group-hover:border-accent/30 group-hover:bg-accent/10 transition-all">
                      <Icon size={14} className="text-text-muted group-hover:text-accent" />
                    </div>
                    <span className="text-sm text-text-secondary group-hover:text-text-primary">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="border-t border-border px-4 py-2 flex items-center gap-4 text-[10px] text-text-muted">
              <span className="flex items-center gap-1">
                <kbd className="border border-border rounded px-1">↑↓</kbd> Navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className="border border-border rounded px-1">↵</kbd> Open
              </span>
              <span className="flex items-center gap-1">
                <kbd className="border border-border rounded px-1">esc</kbd> Dismiss
              </span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
