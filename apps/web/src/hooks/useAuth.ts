'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/apiClient';
import { useAuthStore, type AuthUser } from '@/stores/authStore';
import { useClinicStore } from '@/stores/clinicStore';

interface LoginPayload {
  email: string;
  password: string;
}

// Shape exactly as returned by the NestJS enriched login endpoint
interface BackendLoginResponse {
  accessToken: string;
  clinicMemberships: Array<{
    clinicId: string;
    clinicName: string;
    role: string;
    plan: string;
  }>;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: AuthUser['role'];
    clinicId?: string;
    clinicName?: string;
    avatarUrl?: string;
  };
}

const ROLE_ROUTES: Record<AuthUser['role'], string> = {
  SUPER_ADMIN: '/super-admin',
  CLINIC_OWNER: '/owner/dashboard',
  RECEPTIONIST: '/receptionist/dashboard',
  DOCTOR: '/doctor/dashboard',
  PATIENT: '/patient/dashboard',
};

export function useAuth() {
  const router = useRouter();
  const { user, isAuthenticated, accessToken, logout: storeLogout, login: storeLogin } = useAuthStore();
  const { setActiveClinic, setClinicMemberships } = useClinicStore();

  const loginMutation = useMutation({
    mutationFn: (payload: LoginPayload) =>
      api.post<BackendLoginResponse>('/auth/login', payload),

    onSuccess: (data) => {
      const normalizedUser: AuthUser = {
        id: data.user.id,
        email: data.user.email,
        name: `${data.user.firstName} ${data.user.lastName}`.trim(),
        role: data.user.role,
        clinicId: data.user.clinicId,
        clinicName: data.user.clinicName,
        avatarUrl: data.user.avatarUrl,
      };

      storeLogin(data.accessToken, normalizedUser);

      // Session presence cookie — routing gate for middleware (NOT the JWT)
      document.cookie = `auth-session=1; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Strict`;
      // Role cookie — allows middleware to gate role-based paths without API calls
      document.cookie = `user-role=${normalizedUser.role}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Strict`;

      // Store the full memberships list so clinic-select and the switcher can use it.
      // Primary source: data.clinicMemberships (new API format — ACTIVE-only, filtered)
      // Fallback: reconstruct from data.user.clinicMembers (always present in response)
      //   — used when the API process hasn't reloaded yet after deploy.
      let rawMemberships = data.clinicMemberships ?? [];
      if (rawMemberships.length === 0 && Array.isArray((data.user as any).clinicMembers)) {
        rawMemberships = ((data.user as any).clinicMembers as any[])
          .filter((m: any) => m.status === 'ACTIVE' && m.clinic?.status === 'ACTIVE')
          .map((m: any) => ({
            clinicId: m.clinic.id,
            clinicName: m.clinic.name,
            role: m.role,
            plan: (m.clinic.plan ?? 'PILOT') as import('@/stores/clinicStore').ClinicPlan,
          }));
      }
      const memberships = rawMemberships.map((m: any) => ({
        ...m,
        plan: (m.plan ?? 'PILOT') as import('@/stores/clinicStore').ClinicPlan,
      }));
      setClinicMemberships(memberships);


      // Honour ?redirect= param if present
      let redirectParam = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('redirect')
        : null;
      if (redirectParam?.startsWith('http')) {
        try {
          const parsed = new URL(redirectParam);
          redirectParam = parsed.pathname + parsed.search;
        } catch {
          redirectParam = null;
        }
      }

      // Multi-clinic routing decision
      if (normalizedUser.role === 'SUPER_ADMIN') {
        // Admins never have clinic context — go directly to platform console
        router.push(redirectParam || '/super-admin');
      } else if (memberships.length > 1) {
        // Multi-clinic user — show selector (stores memberships so that page can read them)
        router.push('/clinic-select');
      } else {
        // Single clinic — auto-activate and proceed
        if (memberships.length === 1) {
          setActiveClinic({
            id: memberships[0].clinicId,
            name: memberships[0].clinicName,
            plan: memberships[0].plan as any,
          });
        } else if (normalizedUser.clinicId) {
          setActiveClinic({
            id: normalizedUser.clinicId,
            name: normalizedUser.clinicName || 'My Clinic',
            plan: 'PILOT',
          });
        }
        const destination = redirectParam || ROLE_ROUTES[normalizedUser.role] || '/';
        router.push(destination);
      }

      toast.success(`Welcome back, ${normalizedUser.name.split(' ')[0]}`);
    },


    onError: (err: any) => {
      // Backend errors come through as AxiosError with response body
      // NestJS GlobalExceptionFilter wraps in { success, error: { message } }
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        'Invalid email or password';
      toast.error(msg);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSettled: () => {
      // Clear the session presence cookie so middleware redirects to /login
      document.cookie = 'auth-session=; path=/; max-age=0; SameSite=Strict';
      storeLogout();
      router.push('/login');
      toast.info('Signed out successfully');
    },
  });

  const login = useCallback(
    (payload: LoginPayload) => loginMutation.mutate(payload),
    [loginMutation]
  );

  const logout = useCallback(
    () => logoutMutation.mutate(),
    [logoutMutation]
  );

  return {
    user,
    isAuthenticated,
    accessToken,
    login,
    logout,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
  };
}
