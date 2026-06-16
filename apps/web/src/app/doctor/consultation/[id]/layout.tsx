'use client';

import { useDoctorData } from '@/hooks/useDoctorData';
import { usePathname, useRouter } from 'next/navigation';
import { Skeleton } from '@/components/ui/Skeleton';
import { Activity, Clock, FileText, ChevronLeft, AlertTriangle, PhoneIncoming } from 'lucide-react';
import { clsx } from 'clsx';
import Link from 'next/link';
import { useUIStore } from '@/stores/uiStore';
import { useEffect } from 'react';

export default function ConsultationLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { id: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queueId = params.id;
  
  const { useConsultationContext } = useDoctorData();
  const { data, isLoading } = useConsultationContext(queueId);
  const { setSidebarCollapsed } = useUIStore();

  // Auto-collapse the global sidebar to maximize clinical workspace
  useEffect(() => {
     setSidebarCollapsed(true);
     return () => setSidebarCollapsed(false);
  }, [setSidebarCollapsed]);

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-40 w-full" /></div>;
  }

  // Define tabs
  const tabs = [
    { label: 'Clinical Notes', href: `/doctor/consultation/${queueId}` },
    { label: 'Prescription', href: `/doctor/consultation/${queueId}/rx` },
    { label: 'Completion', href: `/doctor/consultation/${queueId}/completion` },
  ];

  // Real patient data from backend — no fallbacks
  const patient = data?.history?.patient;
  const vitals = data?.history?.todayVitals;
  const previousVisits = data?.history?.previousVisits ?? [];
  const lastVisit = previousVisits[0];
  const pendingFollowUp = data?.history?.pendingFollowUp;

  return (
    <div className="flex h-[calc(100vh-80px)] overflow-hidden gap-6">
      
      {/* ─── Persistent Left History Pane ────────────────────────────── */}
      <div className="w-[320px] shrink-0 border-r border-border pr-6 overflow-y-auto flex flex-col gap-6" style={{ height: '100%' }}>
         
         <button onClick={() => router.push('/doctor/dashboard')} className="flex items-center gap-2 text-xs font-semibold text-text-muted hover:text-text-primary transition-colors w-fit">
            <ChevronLeft size={14} /> Back to Queue
         </button>

         {/* Follow-Up Return Detection Banner — rendered only when patient has a pending/scheduled follow-up */}
         {pendingFollowUp && (
           <div className="flex items-start gap-2 p-3 rounded-lg bg-accent/10 border border-accent/30 text-accent">
             <PhoneIncoming size={14} className="shrink-0 mt-0.5" />
             <div className="min-w-0">
               <p className="text-xs font-bold uppercase tracking-wider">Follow-Up Return</p>
               <p className="text-[11px] mt-0.5 text-text-secondary">
                 {pendingFollowUp.status === 'MISSED' ? 'Missed follow-up — ' : 'Scheduled — '}
                 {pendingFollowUp.scheduledFor
                   ? new Date(pendingFollowUp.scheduledFor).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                   : 'Date not set'}
               </p>
               {pendingFollowUp.notes && (
                 <p className="text-[10px] text-text-muted mt-0.5 truncate" title={pendingFollowUp.notes}>{pendingFollowUp.notes}</p>
               )}
             </div>
           </div>
         )}

         {/* Patient Identity — real data from API */}
         {patient ? (
           <div>
              <h2 className="text-xl font-bold text-text-primary tracking-tight">{patient.fullName}</h2>
              <p className="text-sm text-text-muted mt-1">
                {patient.age && `${patient.age}`}
                {patient.gender && ` • ${patient.gender}`}
                {patient.id && ` • ID: ${patient.id.slice(-6).toUpperCase()}`}
              </p>
           </div>
         ) : (
           <div>
             <Skeleton className="h-6 w-48 mb-2" />
             <Skeleton className="h-4 w-32" />
           </div>
         )}

         {/* Today's Vitals — real data, no fabricated fallback */}
         <div className="glass-card p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-2">
               <Activity size={12} className="text-accent" /> Today's Vitals
            </h3>
            {vitals ? (
              <div className="grid grid-cols-2 gap-y-3">
                 <div>
                    <p className="text-[10px] text-text-muted uppercase tracking-wider">BP</p>
                    <p className="font-mono font-medium text-text-primary">{vitals.bp ?? '—'}</p>
                 </div>
                 <div>
                    <p className="text-[10px] text-text-muted uppercase tracking-wider">Pulse</p>
                    <p className="font-mono font-medium text-text-primary">{vitals.pulse ? `${vitals.pulse} bpm` : '—'}</p>
                 </div>
                 <div>
                    <p className="text-[10px] text-text-muted uppercase tracking-wider">Temp</p>
                    <p className="font-mono font-medium text-text-primary">{vitals.temp ? `${vitals.temp} °C` : '—'}</p>
                 </div>
                 <div>
                    <p className="text-[10px] text-text-muted uppercase tracking-wider">Weight</p>
                    <p className="font-mono font-medium text-text-primary">{vitals.weight ? `${vitals.weight} kg` : '—'}</p>
                 </div>
                 {vitals.height && (
                    <div>
                       <p className="text-[10px] text-text-muted uppercase tracking-wider">Height</p>
                       <p className="font-mono font-medium text-text-primary">{vitals.height} cm</p>
                    </div>
                 )}
                 {vitals.oxygenSat && (
                    <div>
                       <p className="text-[10px] text-text-muted uppercase tracking-wider">SpO₂</p>
                       <p className="font-mono font-medium text-text-primary">{vitals.oxygenSat}%</p>
                    </div>
                 )}
                 {vitals.notes && (
                    <div className="col-span-2 mt-2 pt-2 border-t border-border">
                       <p className="text-xs text-text-secondary italic">"{vitals.notes}"</p>
                    </div>
                 )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-status-warning py-2">
                <AlertTriangle size={14} /> No vitals recorded yet for this visit.
              </div>
            )}
         </div>


         {/* Previous Visit Context — real history from API */}
         {previousVisits.length > 0 ? (
            <div className="space-y-3 opacity-80">
               <h3 className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                 Previous Visit ({lastVisit?.date ? new Date(lastVisit.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Unknown'})
               </h3>
               <div className="p-3 bg-surface-2 rounded-lg border border-border">
                  <p className="text-xs font-medium text-text-primary">{lastVisit?.diagnosis ?? 'No diagnosis recorded'}</p>
                  {lastVisit?.notes && (
                    <p className="text-[10px] text-text-muted mt-1">{lastVisit.notes}</p>
                  )}
               </div>
               {previousVisits.length > 1 && (
                 <p className="text-[10px] text-text-muted">+{previousVisits.length - 1} more visit(s) on record</p>
               )}
            </div>
         ) : (
            <div className="opacity-60">
               <h3 className="text-[10px] font-bold uppercase tracking-wider text-text-muted">No previous visits</h3>
               <p className="text-xs text-text-muted mt-1">New patient or first visit.</p>
            </div>
         )}
      </div>

      {/* ─── Main Clinical Workspace ─────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0" style={{ height: '100%' }}>
         
         {/* Navigation Tabs */}
         <div className="flex gap-1 border-b border-border pb-px mb-6 shrink-0">
            {tabs.map((tab) => {
               const isActive = pathname === tab.href;
               return (
                  <Link
                     key={tab.href}
                     href={tab.href}
                     className={clsx(
                        "px-6 py-3 text-sm font-semibold rounded-t-lg transition-all",
                        isActive 
                          ? "bg-surface-2 text-text-primary border-t border-l border-r border-border border-b-2 border-b-accent" 
                          : "text-text-muted hover:text-text-primary hover:bg-surface-3 border-t border-l border-r border-transparent border-b-2 border-b-transparent"
                     )}
                  >
                     {tab.label}
                  </Link>
               );
            })}
         </div>

         {/* Content Rendered Here */}
         <div className="flex-1 overflow-y-auto pb-20">
            {children}
         </div>
         
      </div>
    </div>
  );
}
