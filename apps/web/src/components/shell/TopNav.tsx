'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Bell, ChevronDown, Command } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useCurrentRole } from '@/hooks/useCurrentRole';
import { useUIStore } from '@/stores/uiStore';
import { useClinicStore } from '@/stores/clinicStore';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { NotificationPanel } from '@/components/shell/NotificationPanel';
import { clsx } from 'clsx';

interface TopNavProps {
  title?: string;
}

export function TopNav({ title }: TopNavProps) {
  const { user } = useAuthStore();
  const { label: roleLabel } = useCurrentRole();
  const { sidebarCollapsed, openCommandPalette } = useUIStore();
  const { activeClinic } = useClinicStore();
  const { logout } = useAuth();
  const { unreadCount } = useNotifications();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const sidebarW = sidebarCollapsed ? 60 : 240;

  return (
    <header
      className="fixed top-0 right-0 z-30 flex items-center gap-4 px-6 border-b border-white/[0.07]"
      style={{
        left: sidebarW,
        height: 56,
        background: 'rgba(8,9,12,0.85)',
        backdropFilter: 'blur(16px)',
        transition: 'left 0.2s cubic-bezier(0.4,0,0.2,1)',
      }}
    >
      {title && (
        <h1 className="text-sm font-semibold text-text-primary hidden md:block">{title}</h1>
      )}

      <div className="flex-1" />

      {/* ─── Search ──────────────────────────────────── */}
      <button
        onClick={openCommandPalette}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-text-muted text-sm hover:border-border-strong transition-all"
      >
        <Search size={13} />
        <span className="text-xs">Search...</span>
        <div className="ml-2 flex items-center gap-0.5 text-[10px] text-text-muted border border-border rounded px-1">
          <Command size={9} /><span>K</span>
        </div>
      </button>

      {/* ─── Notifications ───────────────────────────── */}
      <div className="relative">
        <button
          onClick={() => { setNotifOpen(v => !v); setProfileOpen(false); }}
          className="relative w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:bg-surface-3 hover:text-text-primary transition-all"
          aria-label="Notifications"
        >
          <Bell size={16} />
          {unreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-status-danger text-white text-[9px] font-bold flex items-center justify-center leading-none shadow-md">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-border" />
          )}
        </button>

        <NotificationPanel open={notifOpen} onClose={() => setNotifOpen(false)} />
      </div>

      {/* ─── Profile ─────────────────────────────────── */}
      <div className="relative">
        <button
          onClick={() => { setProfileOpen(v => !v); setNotifOpen(false); }}
          className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-surface-3 transition-all"
        >
          <div className="w-7 h-7 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center shrink-0">
            <span className="text-[11px] font-semibold text-accent">
              {user?.name?.[0]?.toUpperCase() ?? 'U'}
            </span>
          </div>
          <div className="hidden md:flex flex-col items-start leading-none">
            <span className="text-[13px] font-medium text-text-primary">{user?.name?.split(' ')[0] ?? 'User'}</span>
            <span className="text-[10px] text-text-muted mt-0.5">{roleLabel}</span>
          </div>
          <ChevronDown size={13} className="text-text-muted hidden md:block" />
        </button>

        <AnimatePresence>
          {profileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-10 w-56 glass-card py-1.5 z-50"
            >
              <div className="px-4 py-3 border-b border-border">
                <p className="text-sm font-semibold text-text-primary truncate">{user?.name}</p>
                <p className="text-xs text-text-muted truncate mt-0.5">{user?.email}</p>
              </div>
              {activeClinic && (
                <div className="px-4 py-2.5 border-b border-border">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Active Clinic</p>
                  <p className="text-sm text-text-primary mt-0.5">{activeClinic.name}</p>
                </div>
              )}
              <div className="pt-1">
                <button
                  onClick={() => { setProfileOpen(false); logout(); }}
                  className="w-full text-left px-4 py-2 text-sm text-status-danger hover:bg-status-danger-bg transition-colors"
                >
                  Sign out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
