'use client';
import { AppShell } from '@/components/shell/AppShell';
export default function PatientLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="PATIENT" title="My Health">{children}</AppShell>;
}
