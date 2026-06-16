'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PatientSearch } from '@/components/receptionist/PatientSearch';
import { WalkInFlowModal } from '@/components/receptionist/WalkInFlowModal';
import { VitalsEntryDrawer } from '@/components/receptionist/VitalsEntryDrawer';
import { FrontDeskStatusPanel } from '@/components/receptionist/FrontDeskStatusPanel';
import { MetricBlock } from '@/components/ui/MetricBlock';
import { Users, AlertTriangle, PhoneCall, Receipt, Stethoscope } from 'lucide-react';
import { useReceptionistData, QueueEntry } from '@/hooks/useReceptionistData';
import { SkeletonMetricGrid, SkeletonTable } from '@/components/ui/Skeleton';

export default function ReceptionistDashboard() {
  const router = useRouter();
  const { useTodayQueue, useRecoveryTasks } = useReceptionistData();
  const { data: queueData, isLoading } = useTodayQueue();
  const { data: recoveryTasks } = useRecoveryTasks();

  // Walk-in modal state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [searchContext, setSearchContext] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  // Vitals drawer state
  const [vitalsDrawerOpen, setVitalsDrawerOpen] = useState(false);
  const [selectedQueueEntry, setSelectedQueueEntry] = useState<QueueEntry | null>(null);

  const handleCreateNew = (searchValue: string) => {
     setSearchContext(searchValue);
     setSelectedPatientId(null);
     setWalkInOpen(true);
  };

  const handleSelectExisting = (id: string) => {
     setSelectedPatientId(id);
     setWalkInOpen(true);
  };

  const handleCaptureVitals = (entry: QueueEntry) => {
     setSelectedQueueEntry(entry);
     setVitalsDrawerOpen(true);
  };

  // Live metrics derived from real backend data
  const waitingCount = queueData?.filter(q => q.status === 'WAITING')?.length || 0;
  const missingVitalsCount = queueData?.filter(q => q.status === 'WAITING' && !q.vitalsCaptured)?.length || 0;
  const pendingCheckoutCount = queueData?.filter(q => q.status === 'COMPLETED' && q.billingStatus !== 'PAID')?.length || 0;
  const overdueFollowUpCount = recoveryTasks?.filter(t => t.status === 'UNCLAIMED' || t.status === 'IN_PROGRESS')?.length || 0;

  return (
    <div className="space-y-6 pb-20">
      
      {/* ─── Top Command Strip ────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row items-center gap-4 bg-surface-2 p-2 rounded-xl border border-border shadow-glass-sm sticky top-[72px] z-20">
         <div className="w-full md:w-[480px]">
            <PatientSearch onSelect={handleSelectExisting} onCreateNew={handleCreateNew} />
         </div>
         <div className="flex gap-2 w-full md:w-auto ml-auto px-2">
            <button onClick={() => { setSearchContext(''); setSelectedPatientId(null); setWalkInOpen(true); }} className="btn-primary flex-1 md:flex-none">
              + Walk-In Book
            </button>
             <button className="btn-secondary flex-1 md:flex-none border-status-warning/30 text-status-warning hover:bg-status-warning-bg">
                <AlertTriangle size={15}/> 2 Alerts
             </button>
         </div>
      </div>

      {/* ─── Core Metrics Engine ──────────────────────────────────────────────── */}
      <h2 className="heading-3 px-1 mt-6">Live Operations</h2>
      {isLoading ? (
        <SkeletonMetricGrid count={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricBlock label="Active Lobby" value={waitingCount} icon={Users} accentColor="#3b82f6" />
          <MetricBlock label="Vitals Bottleneck" value={missingVitalsCount} 
            icon={Stethoscope} accentColor={missingVitalsCount > 2 ? "#ef4444" : "#f59e0b"} 
          />
          <MetricBlock label="Checkout Pending" value={pendingCheckoutCount} icon={Receipt} accentColor="#f59e0b" />
          <MetricBlock label="Overdue Follow-ups" value={overdueFollowUpCount} icon={PhoneCall} accentColor="#ef4444" />
        </div>
      )}

      {/* ─── Urgent Action Queue ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-1 mt-8 mb-4">
         <h2 className="heading-2 flex items-center gap-2">
            Front Desk Queue
            <span className="badge-info ml-2 text-xs h-5 px-1.5">{queueData?.length || 0} Total</span>
         </h2>
      </div>

      {isLoading ? (
        <div className="glass-card p-6">
           <SkeletonTable rows={4} cols={3} />
        </div>
      ) : (
        <div className="space-y-3">
          {queueData?.length === 0 ? (
             <div className="glass-card p-12 text-center border-dashed border-border">
                <Users size={32} className="mx-auto text-text-muted mb-3 opacity-50" />
                <p className="text-text-primary font-medium">Lobby is currently empty.</p>
                <p className="text-sm text-text-muted mt-1">Use the search bar above to check-in an arrival.</p>
             </div>
          ) : (
             queueData?.map(entry => (
               <FrontDeskStatusPanel 
                 key={entry.id} 
                 entry={entry} 
                 onCaptureVitals={handleCaptureVitals} 
                 onCheckout={(entry) => router.push(`/receptionist/billing/${entry.appointmentId}`)}
               />
             ))
          )}
        </div>
      )}

      {/* Modals & Overlays */}
      <WalkInFlowModal 
         open={walkInOpen} 
         onClose={() => setWalkInOpen(false)} 
         initialSearch={searchContext} 
         patientId={selectedPatientId} 
      />

      <VitalsEntryDrawer 
         open={vitalsDrawerOpen}
         onClose={() => setVitalsDrawerOpen(false)}
         queueEntry={selectedQueueEntry}
      />
    </div>
  );
}
