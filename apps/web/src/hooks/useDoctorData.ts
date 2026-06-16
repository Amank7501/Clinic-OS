'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { queryKeys } from '@/lib/queryKeys';
import { useClinicStore } from '@/stores/clinicStore';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';

export interface DoctorQueueEntry {
  id: string;
  patientId: string;
  patientName: string;
  patientAge: string;
  queueNumber: string;
  status: 'WAITING' | 'IN_ROOM' | 'COMPLETED';
  vitalsCaptured: boolean;
  consultationReady: boolean;
  lastVisit?: string;
  pendingFollowUpContext?: string;
  vitalsPreview?: {
    bp: string;
    pulse: number;
    temp: number;
  }
}

export interface ConsultationDraft {
  id: string;
  queueId: string;
  notes: string;
  followUpIntent: 'REQUIRED' | 'NOT_REQUIRED' | null;
  followUpDate?: string;
  followUpReason?: string;
  priority?: 'NORMAL' | 'PRIORITY' | 'MUST_CALL';
  prescriptionGenerated: boolean;
  deliveryStatus: 'PENDING' | 'DELIVERED' | 'FAILED' | 'PRINTED';
}

export function useDoctorData() {
  const { activeClinicId } = useClinicStore();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const useDoctorQueue = () =>
    useQuery({
      queryKey: ['doctor', 'queue', activeClinicId, user?.id],
      queryFn: () => api.get<DoctorQueueEntry[]>(`/queue?clinicId=${activeClinicId}&doctorId=${user?.id}&today=true`),
      enabled: !!activeClinicId && !!user?.id,
      refetchInterval: 10000,
      select: (data) => data.filter(q => q.status === 'WAITING' || q.status === 'IN_ROOM')
    });

  const useConsultationContext = (queueId: string) => 
    useQuery({
      queryKey: ['consultation', queueId],
      queryFn: () => api.get<{ draft: ConsultationDraft, history: any }>(`/consultation/queue/${queueId}`),
      enabled: !!queueId,
    });

  const useDoctorFollowUps = () =>
    useQuery({
      queryKey: ['doctor', 'followups', activeClinicId, user?.id],
      queryFn: () => api.get<any[]>(`/recovery/follow-ups/doctor?clinicId=${activeClinicId}`),
      enabled: !!activeClinicId && !!user?.id,
      refetchInterval: 15000,
    });

  const lazyCreateMutation = useMutation({
    mutationFn: (queueId: string) => api.post(`/consultation/queue/${queueId}/init`),
    onSuccess: (_, queueId) => {
      queryClient.invalidateQueries({ queryKey: ['consultation', queueId] });
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue', activeClinicId, user?.id] });
    }
  });

  const updateNotesMutation = useMutation({
    mutationFn: ({ queueId, notes }: { queueId: string, notes: string }) => api.patch(`/consultation/queue/${queueId}/notes`, { notes }),
    // Optimistic UI updates handled at component level to ensure strict 0-latency typing
  });

  const setFollowUpIntentMutation = useMutation({
    mutationFn: ({ queueId, payload }: { queueId: string, payload: any }) => api.patch(`/consultation/queue/${queueId}/follow-up`, payload),
    onSuccess: (_, { queueId }) => {
      queryClient.invalidateQueries({ queryKey: ['consultation', queueId] });
    }
  });

  const generatePrescriptionMutation = useMutation({
    mutationFn: ({ queueId, items }: { queueId: string, items: any[] }) => api.post(`/consultation/queue/${queueId}/prescription`, { items }),
    onSuccess: (_, { queueId }) => {
      toast.success('Prescription finalized successfully');
      queryClient.invalidateQueries({ queryKey: ['consultation', queueId] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to generate rx')
  });

  const completeConsultationMutation = useMutation({
    mutationFn: (queueId: string) => api.post(`/consultation/queue/${queueId}/complete`),
    onSuccess: (_, queueId) => {
      toast.success('Consultation completed. Patient moved to billing.');
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['consultations'] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (err: any) => toast.error('Completion Blocked: ' + (err?.response?.data?.message || 'Missing required fields'))
  });

  return {
    useDoctorQueue,
    useConsultationContext,
    useDoctorFollowUps,
    lazyCreateMutation,
    updateNotesMutation,
    setFollowUpIntentMutation,
    generatePrescriptionMutation,
    completeConsultationMutation
  };
}
