'use client';

import { useDoctorData } from '@/hooks/useDoctorData';
import { Card } from '@/components/ui/Card';
import { SkeletonMetricGrid, SkeletonTable } from '@/components/ui/Skeleton';
import { Users, Activity, Clock, FileText, Play } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { MetricBlock } from '@/components/ui/MetricBlock';

export default function DoctorDashboard() {
  const { useDoctorQueue } = useDoctorData();
  const { data: queue, isLoading } = useDoctorQueue();
  const router = useRouter();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="heading-1">My Queue</h1>
        <SkeletonMetricGrid count={3} />
        <SkeletonTable rows={4} cols={2} />
      </div>
    );
  }

  const inRoom = queue?.find(q => q.status === 'IN_ROOM');
  const waitingReady = queue?.filter(q => q.status === 'WAITING' && q.consultationReady) || [];
  const waitingVitals = queue?.filter(q => q.status === 'WAITING' && !q.consultationReady) || [];

  return (
    <div className="space-y-6 pb-20">
      
      <div className="flex items-end justify-between">
        <div>
          <h1 className="heading-1">My Queue</h1>
          <p className="body-sm text-text-muted mt-1">Today's active consultations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricBlock label="Currently In Room" value={inRoom ? 1 : 0} icon={Users} accentColor="#3b82f6" />
        <MetricBlock label="Ready to See" value={waitingReady.length} icon={Activity} accentColor="#10b981" />
        <MetricBlock label="Waiting Vitals" value={waitingVitals.length} icon={Clock} accentColor="#f59e0b" />
      </div>

      <div className="mt-8 space-y-4">
         {/* IN_ROOM Priority */}
         {inRoom && (
            <div className="mb-8">
               <h3 className="text-xs font-bold uppercase tracking-wider text-accent mb-3 ml-1">Active Consultation</h3>
               <QueueCard entry={inRoom} isActive onClick={() => router.push(`/doctor/consultation/${inRoom.id}`)} />
            </div>
         )}

         {/* READY */}
         {waitingReady.length > 0 && (
            <div className="mb-8">
               <h3 className="text-xs font-bold uppercase tracking-wider text-status-success mb-3 ml-1">Ready for Consultation</h3>
               <div className="space-y-3">
                  {waitingReady.map(q => (
                     <QueueCard key={q.id} entry={q} onClick={() => router.push(`/doctor/consultation/${q.id}`)} />
                  ))}
               </div>
            </div>
         )}

         {/* WAITING ON VITALS */}
         {waitingVitals.length > 0 && (
            <div className="mb-8 opacity-70">
               <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-3 ml-1">Waiting on Reception</h3>
               <div className="space-y-3">
                  {waitingVitals.map(q => (
                     <QueueCard key={q.id} entry={q} disabled />
                  ))}
               </div>
            </div>
         )}

         {(!inRoom && waitingReady.length === 0 && waitingVitals.length === 0) && (
            <div className="glass-card p-12 text-center text-text-muted border-dashed border-border mt-8">
               Your queue is completely clear.
            </div>
         )}
      </div>
    </div>
  );
}

function QueueCard({ entry, isActive, disabled, onClick }: { entry: any, isActive?: boolean, disabled?: boolean, onClick?: () => void }) {
   return (
      <div 
         onClick={!disabled ? onClick : undefined}
         className={clsx(
            "glass-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-200",
            isActive ? "border-accent/50 bg-accent/5 shadow-glow-sm cursor-pointer" : 
            disabled ? "opacity-60 grayscale cursor-not-allowed" : "hover:border-status-success/40 cursor-pointer group"
         )}
      >
         <div className="flex items-center gap-5">
            <div className="w-12 h-12 rounded-xl bg-surface-2 border border-border flex flex-col items-center justify-center shrink-0">
               <span className="text-[10px] uppercase text-text-muted font-semibold tracking-wider">#</span>
               <span className="text-lg font-mono text-text-primary font-bold">{entry.queueNumber}</span>
            </div>
            <div>
               <h4 className="text-base font-semibold text-text-primary flex items-center gap-2">
                  {entry.patientName} <span className="text-xs text-text-muted font-normal bg-surface-3 px-1.5 py-0.5 rounded">{entry.patientAge || '32Y'}</span>
               </h4>
               <div className="flex items-center gap-3 mt-1.5 text-xs">
                  {entry.vitalsPreview ? (
                     <span className="flex items-center gap-1.5 text-status-success font-mono bg-status-success/10 px-2 py-0.5 rounded border border-status-success/20">
                        <Activity size={10} /> BP {entry.vitalsPreview.bp} | HR {entry.vitalsPreview.pulse}
                     </span>
                  ) : (
                     <span className="flex items-center gap-1.5 text-status-warning bg-status-warning/10 px-2 py-0.5 rounded border border-status-warning/20">
                        <Clock size={10} /> No Vitals
                     </span>
                  )}
                  {entry.pendingFollowUpContext && (
                     <span className="flex items-center gap-1.5 text-text-muted">
                        <FileText size={10} /> {entry.pendingFollowUpContext}
                     </span>
                  )}
               </div>
            </div>
         </div>

         {!disabled && (
            <div className={clsx("flex items-center justify-center w-10 h-10 rounded-full bg-surface-2 border transition-all",
               isActive ? "bg-accent/20 border-accent text-accent" : "border-border text-text-muted group-hover:bg-status-success group-hover:text-white group-hover:border-status-success/80"
            )}>
               <Play size={16} className={isActive ? "" : "ml-0.5"} />
            </div>
         )}
      </div>
   );
}
