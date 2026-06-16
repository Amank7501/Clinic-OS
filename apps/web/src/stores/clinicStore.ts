import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ClinicPlan = 'PILOT' | 'GROWTH' | 'ENTERPRISE';

export interface ClinicMembership {
  clinicId: string;
  clinicName: string;
  role: string;
  plan: ClinicPlan;
}

interface Clinic {
  id: string;
  name: string;
  plan: ClinicPlan;
  logoUrl?: string;
  timezone?: string;
}

interface ClinicState {
  activeClinic: Clinic | null;
  activeClinicId: string | null;
  jwtToken: string | null;
  // Full list of clinics this user belongs to (for multi-clinic switcher)
  clinicMemberships: ClinicMembership[];

  setActiveClinic: (clinic: Clinic) => void;
  setAuthContext: (token: string) => void;
  setClinicMemberships: (memberships: ClinicMembership[]) => void;
  clearState: () => void;
}

export const useClinicStore = create<ClinicState>()(
  persist(
    (set) => ({
      activeClinic: null,
      activeClinicId: null,
      jwtToken: null,
      clinicMemberships: [],

      setActiveClinic: (clinic) =>
        set({ activeClinic: clinic, activeClinicId: clinic.id }),

      setAuthContext: (token) => set({ jwtToken: token }),

      setClinicMemberships: (memberships) => set({ clinicMemberships: memberships }),

      clearState: () =>
        set({ activeClinic: null, activeClinicId: null, jwtToken: null, clinicMemberships: [] }),
    }),
    { name: 'clinic-os-clinic' }
  )
);
