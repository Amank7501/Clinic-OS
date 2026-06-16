'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Building2, Activity, Zap, Users, AlertTriangle, ArrowLeft, HeartHandshake } from 'lucide-react';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/Skeleton';
import clsx from 'clsx';

export default function ClinicDeepInspection({ params }: { params: { id: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ['founder', 'clinics', params.id],
    queryFn: () => api.get<any>(`/founder/clinics/${params.id}/inspection`)
  });

  if (isLoading) return <div className="p-8"><Skeleton className="h-64 w-full rounded-xl" /></div>;
  if (!data) return <div className="p-8 text-center text-text-muted">Failed to load clinic data.</div>;

  return (
    <div className="space-y-6 max-w-5xl pb-12">
      <Link href="/super-admin/clinics" className="flex items-center gap-2 text-sm text-text-muted hover:text-accent transition-colors w-fit">
         <ArrowLeft size={16} /> Back to Roster
      </Link>

      <div className="flex justify-between items-start">
        <div>
          <h1 className="heading-1 flex items-center gap-3">
            {data.clinic.name}
          </h1>
          <p className="body-sm text-text-muted mt-1">
            Deep Diagnostic Readout • Tier: {data.clinic.tier}
          </p>
        </div>
        <StatusBadge variant={data.clinic.subscriptionStatus === 'ACTIVE' ? 'success' : 'warning'} label={`SUB: ${data.clinic.subscriptionStatus}`} size="md" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         {/* Operations Core */}
         <Card padding="lg" className="col-span-2 space-y-6">
            <h2 className="text-xl font-bold flex items-center gap-2"><Zap className="text-accent" /> Pilot State & Readiness</h2>
            
            {data.pilotState ? (
              <div className="bg-surface-2 p-4 rounded-xl border border-border">
                 <div className="flex justify-between items-center mb-4">
                    <span className="text-sm font-semibold text-text-muted uppercase tracking-wider">Pilot Status</span>
                    <StatusBadge variant={data.pilotState.status === 'ACTIVE' ? 'purple' : 'muted'} label={data.pilotState.status} />
                 </div>
                 <div className="space-y-3">
                   <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Owner Willing ROI</span>
                      <span className="text-text-primary font-bold">{data.pilotState.ownerWillingROI ? 'YES' : 'NO'}</span>
                   </div>
                   <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Leakage Admitted</span>
                      <span className="text-text-primary font-bold">{data.pilotState.leakageAdmitted ? 'YES' : 'NO'}</span>
                   </div>
                   <div className="flex justify-between text-sm pt-3 border-t border-border/50">
                      <span className="text-text-secondary">Renewal Risk Flag</span>
                      {data.isRenewalRisk ? (
                        <span className="text-status-danger font-bold flex items-center gap-1"><AlertTriangle size={14}/> AT RISK</span>
                      ) : (
                        <span className="text-status-success font-bold flex items-center gap-1"><Activity size={14}/> HEALTHY</span>
                      )}
                   </div>
                 </div>
              </div>
            ) : (
               <div className="bg-surface-2 p-4 rounded-xl border border-border border-dashed text-center text-text-muted text-sm">
                  No explicit pilot execution recorded.
               </div>
            )}

            {/* Proof of Value */}
            <h3 className="text-lg font-bold flex items-center gap-2 pt-4 border-t border-border"><HeartHandshake className="text-status-success" /> Generated Proof of Value</h3>
            {data.recoveredMetrics ? (
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-status-success/10 border border-status-success/30 p-4 rounded-xl text-center">
                     <div className="text-2xl font-black text-status-success">₹{data.recoveredMetrics.revenueRecovered}</div>
                     <div className="text-xs font-semibold text-status-success/70 uppercase tracking-wider mt-1">Dues Recovered</div>
                  </div>
                  <div className="bg-accent/10 border border-accent/30 p-4 rounded-xl text-center">
                     <div className="text-2xl font-black text-accent">{data.recoveredMetrics.appointmentsRecovered}</div>
                     <div className="text-xs font-semibold text-accent/70 uppercase tracking-wider mt-1">Appointments Rebooked</div>
                  </div>
               </div>
            ) : (
               <div className="text-sm text-text-muted">Value metrics unavailable. Pilot may not be actively tracking.</div>
            )}
         </Card>

         {/* Personnel */}
         <div className="space-y-6">
            <Card padding="lg">
              <h2 className="text-lg font-bold flex items-center gap-2 mb-4"><Users className="text-accent" /> Assigned Champion</h2>
              {data.champion ? (
                 <div className="space-y-1">
                   <div className="font-bold text-text-primary">{data.champion.fullName}</div>
                   <div className="text-sm text-text-muted">{data.champion.role}</div>
                   <div className="mt-2">
                     <StatusBadge variant="purple" label="SYSTEM CHAMPION" size="sm" />
                   </div>
                 </div>
              ) : (
                 <div className="text-sm text-status-danger flex items-center gap-2 bg-status-danger/10 p-3 rounded-lg border border-status-danger/30">
                    <AlertTriangle size={16} /> No internal champion assigned. Adoption at extreme risk.
                 </div>
              )}
            </Card>

            <Card padding="lg">
              <h2 className="text-lg font-bold flex items-center gap-2 mb-4"><Users className="text-text-secondary" /> Personnel Roster</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                 {data.team?.map((u: any) => (
                    <div key={u.id} className="text-sm border-b border-border last:border-0 pb-2 mb-2 last:pb-0 last:mb-0">
                       <div className="font-semibold text-text-primary">{u.fullName}</div>
                       <div className="text-xs text-text-muted">{u.role}</div>
                    </div>
                 ))}
                 {data.team?.length === 0 && <div className="text-sm text-text-muted">No personnel.</div>}
              </div>
            </Card>
         </div>
      </div>
    </div>
  );
}
