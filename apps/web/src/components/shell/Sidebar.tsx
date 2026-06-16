'use client';

import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import {
  LayoutDashboard, Shield, Receipt,
  FolderOpen, UserCheck, PhoneCall, LogOut,
  ChevronLeft, ChevronRight, Stethoscope,
  Building2, Activity, Layers, BarChart3,
  CreditCard, Settings, Calendar, Users,
  Bell, FlaskConical, ArrowLeftRight
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useAuth } from '@/hooks/useAuth';
import { useClinicStore } from '@/stores/clinicStore';
import { useAuthStore } from '@/stores/authStore';
import { useQueryClient } from '@tanstack/react-query';
import type { UserRole } from '@/stores/authStore';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  SUPER_ADMIN: [
    { label: 'Platform Console', href: '/super-admin', icon: Shield },
    { label: 'Clinics', href: '/super-admin/clinics', icon: Building2 },
    { label: 'Audit Explorer', href: '/super-admin/audit', icon: Activity },
    { label: 'Launch Panel', href: '/super-admin/launch', icon: Layers },
    { label: 'Founder View', href: '/super-admin/founder', icon: BarChart3 },
  ],
  CLINIC_OWNER: [
    { label: 'Dashboard', href: '/owner/dashboard', icon: LayoutDashboard },
    { label: 'Governance', href: '/owner/governance', icon: UserCheck },
    { label: 'Analytics', href: '/owner/analytics', icon: BarChart3 },
    { label: 'Billing', href: '/owner/billing', icon: CreditCard },
    { label: 'Settings', href: '/owner/settings', icon: Settings },
  ],
  RECEPTIONIST: [
    { label: 'Dashboard', href: '/receptionist/dashboard', icon: LayoutDashboard },
    { label: 'Appointments', href: '/receptionist/appointments', icon: Calendar },
    { label: 'Patients', href: '/receptionist/patients', icon: Users },
    { label: 'Queue', href: '/receptionist/queue', icon: Activity },
    { label: 'Billing', href: '/receptionist/billing', icon: Receipt },
    { label: 'Recovery', href: '/receptionist/recovery', icon: PhoneCall, badge: 'URGENT' },
  ],
  DOCTOR: [
    { label: 'Dashboard', href: '/doctor/dashboard', icon: LayoutDashboard },
    { label: 'My Queue', href: '/doctor/queue', icon: Activity },
    { label: 'Consultations', href: '/doctor/consultations', icon: Stethoscope },
    { label: 'Patients', href: '/doctor/patients', icon: Users },
    { label: 'Follow-ups', href: '/doctor/followups', icon: Bell },
    { label: 'Reports', href: '/doctor/reports', icon: FlaskConical },
  ],
  PATIENT: [
    { label: 'My Health', href: '/patient/dashboard', icon: FolderOpen },
    { label: 'Appointments', href: '/patient/appointments', icon: Calendar },
    { label: 'Billing', href: '/patient/billing', icon: Receipt },
  ],
};

interface SidebarProps {
  role: UserRole;
}

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  const { logout } = useAuth();
  const { activeClinic, clinicMemberships } = useClinicStore();
  const { user } = useAuthStore();
  const items = NAV_BY_ROLE[role] ?? [];
  const canSwitchClinic = clinicMemberships.length > 1;

  const handleClinicSwitch = () => {
    queryClient.clear(); // Flush all clinic-scoped cache before switching
    router.push('/clinic-select');
  };

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 60 : 240 }}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      className="fixed left-0 top-0 bottom-0 z-40 flex flex-col overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #0e1016 0%, rgba(8,9,12,0.98) 100%)',
        borderRight: '1px solid rgba(255,255,255,0.07)',
      }}
    >
      {/* ─── Logo + Clinic Identity ─────────────────────────────── */}
      <div className="flex items-center gap-3 px-3 h-14 border-b border-white/[0.07] shrink-0">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shrink-0 shadow-glow-sm">
          <Stethoscope size={15} className="text-white" />
        </div>
        <AnimatePresence initial={false}>
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.15 }}
              className="min-w-0"
            >
              <p className="text-sm font-semibold text-text-primary truncate">
                {activeClinic?.name || 'Clinic OS'}
              </p>
              {user?.role && (
                <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5" style={{ color: '#6366f1' }}>
                  {user.role.replace('_', ' ')}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ─── Nav ───────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 flex flex-col gap-0.5">
        {items.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === item.href
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'flex items-center gap-3 mx-2 px-2.5 py-2.5 rounded-lg transition-all duration-150 group relative',
                isActive
                  ? 'bg-accent/[0.12] text-accent border border-accent/20'
                  : 'text-text-secondary hover:bg-white/[0.04] hover:text-text-primary'
              )}
            >
              <Icon
                size={18}
                className={clsx(
                  'shrink-0 transition-colors',
                  isActive ? 'text-accent' : 'text-text-muted group-hover:text-text-secondary'
                )}
              />
              <AnimatePresence initial={false}>
                {!sidebarCollapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.1 }}
                    className="text-sm font-medium truncate"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>

              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r-full bg-accent"
                />
              )}

              {sidebarCollapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-surface-2 border border-border text-text-primary text-xs rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-glass-sm">
                  {item.label}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* ─── Bottom Actions ─────────────────────────────────── */}
      <div className="shrink-0 border-t border-white/[0.07] p-2 flex flex-col gap-1">

        {/* Clinic Switcher — only shown when user belongs to 2+ clinics */}
        {canSwitchClinic && (
          <button
            onClick={handleClinicSwitch}
            title="Switch Clinic"
            className="flex items-center gap-3 w-full px-2.5 py-2.5 rounded-lg text-text-muted hover:text-accent hover:bg-accent/10 transition-all duration-150 group"
          >
            <ArrowLeftRight size={16} className="shrink-0" />
            <AnimatePresence initial={false}>
              {!sidebarCollapsed && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-sm font-medium"
                >
                  Switch Clinic
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        )}

        <button
          onClick={() => { logout(); }}
          className="flex items-center gap-3 w-full px-2.5 py-2.5 rounded-lg text-text-muted hover:text-status-danger hover:bg-status-danger-bg transition-all duration-150 group"
        >
          <LogOut size={16} className="shrink-0" />
          <AnimatePresence initial={false}>
            {!sidebarCollapsed && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-sm font-medium"
              >
                Sign out
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        <button
          onClick={toggleSidebar}
          className="flex items-center justify-center w-full px-2.5 py-2 rounded-lg text-text-muted hover:bg-white/[0.04] hover:text-text-primary transition-all duration-150"
        >
          {sidebarCollapsed ? (
            <ChevronRight size={15} />
          ) : (
            <div className="flex items-center gap-2 w-full">
              <ChevronLeft size={15} />
              <span className="text-xs">Collapse</span>
            </div>
          )}
        </button>
      </div>
    </motion.aside>
  );
}
