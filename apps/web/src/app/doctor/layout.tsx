'use client';
import { AppShell } from '@/components/shell/AppShell';
export default function DoctorLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="DOCTOR" title="Consultations">{children}</AppShell>;
}
