'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { ImpersonationBanner } from './ImpersonationBanner';
import { CommandPalette } from './CommandPalette';
import { useUIStore } from '@/stores/uiStore';
import { useAuthStore, type UserRole } from '@/stores/authStore';

interface AppShellProps {
  children: React.ReactNode;
  role: UserRole;
  title?: string;
}

export function AppShell({ children, role, title }: AppShellProps) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const { sidebarCollapsed } = useUIStore();

  // Role guard
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (user?.role && user.role !== role) {
      // Redirect to correct role workspace
      const ROLE_HOME: Record<UserRole, string> = {
        SUPER_ADMIN: '/super-admin',
        CLINIC_OWNER: '/owner/dashboard',
        RECEPTIONIST: '/receptionist/dashboard',
        DOCTOR: '/doctor/dashboard',
        PATIENT: '/patient/dashboard',
      };
      router.replace(ROLE_HOME[user.role]);
    }
  }, [isAuthenticated, user, role, router]);

  const sidebarW = sidebarCollapsed ? 60 : 240;

  return (
    <>
      <ImpersonationBanner />
      <Sidebar role={role} />
      <TopNav title={title} />

      <motion.main
        animate={{ paddingLeft: sidebarW }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        className="min-h-screen pt-14"
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="p-6 max-w-[1600px]"
        >
          {children}
        </motion.div>
      </motion.main>

      <CommandPalette />
    </>
  );
}
