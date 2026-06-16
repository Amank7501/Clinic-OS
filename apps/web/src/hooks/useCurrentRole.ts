'use client';

import { useAuthStore, type UserRole } from '@/stores/authStore';

const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  CLINIC_OWNER: 'Clinic Owner',
  RECEPTIONIST: 'Receptionist',
  DOCTOR: 'Doctor',
  PATIENT: 'Patient',
};

export function useCurrentRole() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? null;

  return {
    role,
    label: role ? ROLE_LABELS[role] : null,
    isSuperAdmin: role === 'SUPER_ADMIN',
    isOwner: role === 'CLINIC_OWNER',
    isReceptionist: role === 'RECEPTIONIST',
    isDoctor: role === 'DOCTOR',
    isPatient: role === 'PATIENT',
    isStaff: role === 'RECEPTIONIST' || role === 'DOCTOR' || role === 'CLINIC_OWNER',
    hasRole: (r: UserRole) => role === r,
    hasAnyRole: (...roles: UserRole[]) => role !== null && roles.includes(role),
  };
}
