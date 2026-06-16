'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { WalkInFlowModal } from '@/components/receptionist/WalkInFlowModal';
import { Card } from '@/components/ui/Card';
import {
  Calendar,
  UserPlus,
  Clock,
  CheckCircle2,
  XCircle,
  User,
  Phone,
  Hash,
  RefreshCw,
} from 'lucide-react';
import { clsx } from 'clsx';

const STATUS_CONFIG: Record<string, { variant: string; label: string }> = {
  SCHEDULED: { variant: 'info', label: 'Scheduled' },
  CHECKED_IN: { variant: 'success', label: 'Checked In' },
  COMPLETED: { variant: 'muted', label: 'Completed' },
  CANCELLED: { variant: 'danger', label: 'Cancelled' },
  NO_SHOW: { variant: 'warning', label: 'No Show' },
};

export default function ReceptionistAppointmentsPage() {
  const { activeClinicId } = useClinicStore();
  const queryClient = useQueryClient();
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [refetching, setRefetching] = useState(false);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['appointments', 'today', activeClinicId],
    queryFn: () => api.get<any[]>('/appointments'),
    enabled: !!activeClinicId,
    refetchInterval: 30_000,
  });

  const handleRefetch = async () => {
    setRefetching(true);
    await queryClient.invalidateQueries({ queryKey: ['appointments', 'today', activeClinicId] });
    setRefetching(false);
  };

  const total = appointments?.length ?? 0;
  const checkedIn = appointments?.filter(a => a.status === 'CHECKED_IN').length ?? 0;
  const completed = appointments?.filter(a => a.status === 'COMPLETED').length ?? 0;
  const cancelled = appointments?.filter(a => a.status === 'CANCELLED').length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="heading-1 flex items-center gap-3">
            <Calendar size={26} className="text-accent" />
            Today's Appointments
          </h1>
          <p className="body-sm text-text-muted mt-1">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleRefetch}
            className="btn-secondary h-9 w-9 p-0 flex items-center justify-center"
            title="Refresh"
          >
            <RefreshCw size={14} className={clsx(refetching && 'animate-spin')} />
          </button>
          <button onClick={() => setWalkInOpen(true)} className="btn-primary flex items-center gap-2">
            <UserPlus size={15} />
            New Walk-In
          </button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total Today', value: total, icon: Calendar, color: 'text-accent' },
          { label: 'Checked In', value: checkedIn, icon: CheckCircle2, color: 'text-status-success' },
          { label: 'Completed', value: completed, icon: CheckCircle2, color: 'text-text-muted' },
          { label: 'Cancelled', value: cancelled, icon: XCircle, color: 'text-status-danger' },
        ].map((s) => (
          <div key={s.label} className="glass-card p-4 flex items-center gap-3">
            <s.icon size={18} className={s.color} />
            <div>
              <p className="text-2xl font-bold font-mono text-text-primary">{s.value}</p>
              <p className="text-[10px] uppercase tracking-wider text-text-muted mt-0.5">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Appointment list */}
      <Card>
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
          </div>
        ) : appointments?.length === 0 ? (
          <div className="py-16 text-center text-text-muted">
            <Calendar size={40} className="mx-auto opacity-20 mb-3" />
            <p className="font-semibold">No appointments scheduled today</p>
            <p className="text-sm mt-1">Use the New Walk-In button to register a walk-in patient.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {/* Header */}
            <div className="grid grid-cols-[60px_1fr_150px_120px_120px] gap-4 px-4 py-2 text-[10px] uppercase tracking-widest text-text-muted font-semibold">
              <span className="flex items-center gap-1"><Hash size={10} /> Token</span>
              <span className="flex items-center gap-1"><User size={10} /> Patient</span>
              <span className="flex items-center gap-1"><Clock size={10} /> Time</span>
              <span>Type</span>
              <span>Status</span>
            </div>
            {appointments?.map((appt) => {
              const statusCfg = STATUS_CONFIG[appt.status] ?? { variant: 'muted', label: appt.status };
              return (
                <div
                  key={appt.id}
                  className="grid grid-cols-[60px_1fr_150px_120px_120px] gap-4 px-4 py-3 items-center hover:bg-surface-2/60 transition-colors"
                >
                  {/* Token number */}
                  <div className="font-mono text-sm font-bold text-text-primary">
                    {appt.queueEntry ? (
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-accent/10 text-accent">
                        {appt.queueEntry.tokenNumber}
                      </span>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </div>

                  {/* Patient */}
                  <div>
                    <p className="text-sm font-semibold text-text-primary">{appt.patient?.fullName ?? 'Unknown'}</p>
                    <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                      <Phone size={10} />
                      {appt.patient?.phone ?? '—'}
                    </p>
                  </div>

                  {/* Time */}
                  <div className="text-sm text-text-secondary font-mono">
                    {new Date(appt.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </div>

                  {/* Type */}
                  <StatusBadge
                    variant={appt.type === 'WALK_IN' ? 'warning' : 'info'}
                    label={appt.type === 'WALK_IN' ? 'Walk-In' : 'Regular'}
                    size="sm"
                  />

                  {/* Status */}
                  <StatusBadge variant={statusCfg.variant as any} label={statusCfg.label} size="sm" />
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <WalkInFlowModal
        open={walkInOpen}
        onClose={() => {
          setWalkInOpen(false);
          queryClient.invalidateQueries({ queryKey: ['appointments', 'today', activeClinicId] });
        }}
      />
    </div>
  );
}
