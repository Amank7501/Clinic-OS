'use client';
import { AppShell } from '@/components/shell/AppShell';
export default function ReceptionistLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="RECEPTIONIST" title="Front Desk">{children}</AppShell>;
}
