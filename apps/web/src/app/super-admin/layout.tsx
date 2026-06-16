'use client';
import { AppShell } from '@/components/shell/AppShell';
export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="SUPER_ADMIN" title="Super Admin">{children}</AppShell>;
}
