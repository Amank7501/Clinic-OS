'use client';
import { AppShell } from '@/components/shell/AppShell';
export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="CLINIC_OWNER" title="Clinic Metrics">{children}</AppShell>;
}
