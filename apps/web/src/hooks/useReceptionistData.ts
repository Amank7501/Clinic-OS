'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { queryKeys } from '@/lib/queryKeys';
import { useClinicStore } from '@/stores/clinicStore';
import { toast } from 'sonner';

// Simplified types for Receptionist data hooks
export interface Patient {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  unpaidDues: number;
  latestAppointment?: {
    id: string;
    scheduledAt: string;
    status: string;
    type: string;
  } | null;
  pendingFollowUp?: {
    status: string;
    scheduledFor: string;
  } | null;
}

export interface VitalsPreview {
  id?: string;
  bp?: string | null;
  pulse?: number | null;
  temp?: number | null;
  weight?: number | null;
  notes?: string | null;
}

export interface QueueEntry {
  id: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  queueNumber: string;
  status: 'WAITING' | 'IN_ROOM' | 'COMPLETED' | 'CANCELLED';
  billingStatus?: 'UNBILLED' | 'PENDING' | 'PAID';
  vitalsCaptured: boolean;
  consultationReady: boolean;
  checkedInAt: string;
  vitalsPreview?: VitalsPreview | null;
  vitalsStatus?: 'PENDING' | 'PARTIAL' | 'COMPLETED';
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  startTime: string;
  status: 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
}

export interface RecoveryTask {
  id: string;
  patientName: string;
  phone: string;
  reason: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  createdAt: string;
  scheduledFor: string;
  assignedTo?: string | null;
  status: 'UNCLAIMED' | 'IN_PROGRESS' | 'RESOLVED' | 'FAILED';
}

export function useReceptionistData() {
  const { activeClinicId } = useClinicStore();
  const queryClient = useQueryClient();

  // Always fetches — shows recent patients when no search term, filters when searching
  const usePatientsSearch = (searchTerm: string) =>
    useQuery({
      queryKey: ['patients', 'search', activeClinicId, searchTerm],
      queryFn: () => api.get<Patient[]>(
        searchTerm.length >= 2
          ? `/patients?search=${encodeURIComponent(searchTerm)}`
          : `/patients`
      ),
      enabled: !!activeClinicId,
      staleTime: 30_000,
    });

  const usePatientHistory = (patientId: string | null) =>
    useQuery({
      queryKey: ['patients', 'history', activeClinicId, patientId],
      queryFn: () => api.get<any>(`/patients/${patientId}/history?clinicId=${activeClinicId}`),
      enabled: !!activeClinicId && !!patientId,
    });

  const useTodayQueue = () =>
    useQuery({
      queryKey: queryKeys.queue(activeClinicId!),
      queryFn: () => api.get<QueueEntry[]>(`/queue?clinicId=${activeClinicId}&today=true`),
      enabled: !!activeClinicId,
      refetchInterval: 15000, // Live poll every 15s
    });

  const useTodayAppointments = () =>
    useQuery({
      queryKey: queryKeys.appointments(activeClinicId!, 'today'),
      queryFn: () => api.get<Appointment[]>(`/appointment?clinicId=${activeClinicId}&date=today`),
      enabled: !!activeClinicId,
    });

  // Mutations
  const checkInMutation = useMutation({
    mutationFn: (appointmentId: string) => api.post<{ queue: QueueEntry }>(`/appointments/${appointmentId}/check-in`),
    onSuccess: () => {
      toast.success('Patient checked in successfully');
      queryClient.invalidateQueries({ queryKey: queryKeys.queue(activeClinicId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments(activeClinicId!, 'today') });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Check-in failed'),
  });

  const saveVitalsMutation = useMutation({
    mutationFn: ({ queueId, payload }: { queueId: string, payload: any }) => 
      api.post(`/queue/${queueId}/vitals`, payload),
    onSuccess: () => {
      toast.success('Vitals saved successfully!');
      queryClient.invalidateQueries({ queryKey: queryKeys.queue(activeClinicId!) });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save vitals'),
  });

  const useRecoveryTasks = () =>
    useQuery({
      queryKey: ['recovery', 'tasks', activeClinicId],
      queryFn: () => api.get<RecoveryTask[]>(`/recovery/follow-ups/tasks`),
      enabled: !!activeClinicId,
      refetchInterval: 15000,
    });

  const claimTaskMutation = useMutation({
    mutationFn: (followUpId: string) => api.post(`/recovery/follow-ups/${followUpId}/claim`),
    onSuccess: () => {
      toast.success('Task claimed successfully');
      queryClient.invalidateQueries({ queryKey: ['recovery', 'tasks', activeClinicId] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to claim task'),
  });

  const resolveTaskMutation = useMutation({
    mutationFn: ({ followUpId, outcome, notes, callbackScheduledAt }: { followUpId: string, outcome: string, notes: string, callbackScheduledAt?: string }) => 
      api.post(`/recovery/follow-ups/${followUpId}/outcome`, { outcome, notes, callbackScheduledAt }),
    onSuccess: () => {
      toast.success('Task resolved & logged successfully');
      queryClient.invalidateQueries({ queryKey: ['recovery', 'tasks', activeClinicId] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to resolve task'),
  });

  return {
    usePatientsSearch,
    usePatientHistory,
    useTodayQueue,
    useTodayAppointments,
    checkInMutation,
    saveVitalsMutation,
    useRecoveryTasks,
    claimTaskMutation,
    resolveTaskMutation,
  };
}
