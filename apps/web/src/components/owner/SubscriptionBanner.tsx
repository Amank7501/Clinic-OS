'use client';

import { useClinicStore } from '@/stores/clinicStore';
import { AlertCircle, FileX } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';

export function SubscriptionBanner() {
  const { activeClinicId } = useClinicStore();
  
  const { data } = useQuery({
     queryKey: ['clinic', 'billing', activeClinicId],
     queryFn: () => api.get<{ status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED', reason?: string }>(`/clinic/${activeClinicId}/subscription`),
     enabled: !!activeClinicId,
  });

  if (!data || data.status === 'ACTIVE') return null;

  return (
    <div className="bg-status-danger-bg border-b-2 border-status-danger px-6 py-3 flex items-start gap-3 w-full animate-in slide-in-from-top fade-in duration-300">
      <AlertCircle size={20} className="text-status-danger shrink-0 mt-0.5" />
      <div>
         <h3 className="text-sm font-bold text-status-danger uppercase tracking-wider mb-0.5">Subscription {data.status}</h3>
         <p className="text-xs text-status-danger/80">
            {data.reason || 'Payment failure.'} Your workspace is currently in <strong className="font-mono">READ-ONLY MODE</strong>.
         </p>
         <ul className="mt-2 space-y-1 text-xs text-status-danger/70 font-medium">
            <li className="flex items-center gap-1"><FileX size={12} /> Cannot activate new staff or dispatch invites.</li>
            <li className="flex items-center gap-1"><FileX size={12} /> Cannot generate new invoices or checkout patients.</li>
            <li className="flex items-center gap-1"><FileX size={12} /> Cannot finalize consultations.</li>
         </ul>
      </div>
    </div>
  );
}
