import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'CLINIC_OWNER'
  | 'RECEPTIONIST'
  | 'DOCTOR'
  | 'PATIENT';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  clinicId?: string;
  clinicName?: string;
  avatarUrl?: string;
}

interface ImpersonationState {
  isImpersonating: boolean;
  originalUser?: AuthUser;
  impersonatedUser?: AuthUser;
  expiresAt?: string;
  reason?: string;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  impersonation: ImpersonationState;

  // Actions
  isImpersonating: boolean;
  impersonationReason: string | null;
  impersonationStartTime: number | null;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  startImpersonation: (token: string, user: AuthUser, reason: string) => void;
  clearImpersonation: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      impersonation: { isImpersonating: false },
      isImpersonating: false,
      impersonationReason: null,
      impersonationStartTime: null,

      login: (token, user) => set({ accessToken: token, user, isAuthenticated: true }),

      logout: () => set({ accessToken: null, user: null, isAuthenticated: false, isImpersonating: false, impersonationReason: null, impersonationStartTime: null }),

      startImpersonation: (token, user, reason) => set({ 
         accessToken: token, 
         user, 
         isImpersonating: true, 
         impersonationReason: reason,
         impersonationStartTime: Date.now()
      }),

      clearImpersonation: () => set({ isImpersonating: false, impersonationReason: null, impersonationStartTime: null }),
    }),
    {
      name: 'clinic-os-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
