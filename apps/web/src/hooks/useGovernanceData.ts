'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { toast } from 'sonner';

export type AccountLifecycle = 'INVITED' | 'ACCEPTED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export type UserRole = 'DOCTOR' | 'RECEPTIONIST' | 'OWNER' | 'SUPER_ADMIN';

export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountLifecycle;
  invitedAt: string;
  acceptedAt?: string;
  activatedAt?: string;
}

export interface SecurityAudit {
  id: string;
  event: string;
  severity: SeverityLevel;
  actor: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface ClinicExpansionData {
   id: string;
   name: string;
   onboardingState: 'OFFLINE_BINDER' | 'PILOT_READY' | 'LIVE' | 'CHURN_RISK';
   billingStatus: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
   recoveredRevenue: number;
   renewalRisk: 'LOW' | 'MEDIUM' | 'HIGH';
}

export function useGovernanceData() {
  const { activeClinicId } = useClinicStore();
  const queryClient = useQueryClient();

  const useStaffMatrix = () => 
     useQuery({
        queryKey: ['governance', 'staff', activeClinicId],
        queryFn: () => api.get<StaffMember[]>(`/governance/staff?clinicId=${activeClinicId}`),
        enabled: !!activeClinicId,
     });

  const useSecurityAudits = () =>
     useQuery({
        queryKey: ['governance', 'audits', activeClinicId],
        queryFn: () => api.get<SecurityAudit[]>(`/governance/audits?clinicId=${activeClinicId}`),
        enabled: !!activeClinicId,
        refetchInterval: 30000,
     });
     
  const useExpansionMatrix = () =>
     useQuery({
        queryKey: ['super-admin', 'clinics'],
        queryFn: () => api.get<ClinicExpansionData[]>(`/super-admin/clinics`),
     });

  const inviteMemberMutation = useMutation({
    mutationFn: ({ email, role }: { email: string, role: UserRole }) => api.post(`/governance/invite`, { clinicId: activeClinicId, email, role }),
    onSuccess: () => {
      toast.success('Secure invite dispatched.');
      queryClient.invalidateQueries({ queryKey: ['governance', 'staff'] });
    }
  });

  const activateMemberMutation = useMutation({
    mutationFn: (staffId: string) => api.post(`/governance/staff/${staffId}/activate`),
    onSuccess: () => {
      toast.success('Member explicitly activated. Platform access granted.');
      queryClient.invalidateQueries({ queryKey: ['governance', 'staff'] });
    }
  });

  const revokeMemberMutation = useMutation({
    mutationFn: (staffId: string) => api.post(`/governance/staff/${staffId}/revoke`),
    onSuccess: () => {
      toast.success('Access revoked instantly.');
      queryClient.invalidateQueries({ queryKey: ['governance', 'staff'] });
    }
  });

  return {
    useStaffMatrix,
    useSecurityAudits,
    useExpansionMatrix,
    inviteMemberMutation,
    activateMemberMutation,
    revokeMemberMutation
  };
}
