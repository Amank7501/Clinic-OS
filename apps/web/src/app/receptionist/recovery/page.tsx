'use client';

import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PhoneCall, PhoneForwarded, MessageSquare, AlertTriangle, CheckCircle, Clock, ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores/authStore';

import { Skeleton } from '@/components/ui/Skeleton';
import { useReceptionistData } from '@/hooks/useReceptionistData';
import type { RecoveryTask } from '@/hooks/useReceptionistData';

export default function RecoveryCenter() {
  const { user } = useAuthStore();
  const { useRecoveryTasks, claimTaskMutation, resolveTaskMutation } = useReceptionistData();
  const { data: tasks, isLoading } = useRecoveryTasks();

  const [activeTab, setActiveTab] = useState<'UNCLAIMED' | 'MY_LIST'>('UNCLAIMED');

  const [loggingTask, setLoggingTask] = useState<RecoveryTask | null>(null);
  const [callNotes, setCallNotes] = useState('');

  const unclaimed = tasks?.filter(t => t.status === 'UNCLAIMED') || [];
  const myList = tasks?.filter(t => t.assignedTo === user?.id && t.status === 'IN_PROGRESS') || [];

  const claimTask = (id: string) => {
    claimTaskMutation.mutate(id, {
      onSuccess: () => setActiveTab('MY_LIST')
    });
  };

  const resolveTask = (outcome: 'RESOLVED' | 'FAILED') => {
    if (!loggingTask) return;
    resolveTaskMutation.mutate({ followUpId: loggingTask.id, outcome, notes: callNotes }, {
      onSuccess: () => {
        setLoggingTask(null);
        setCallNotes('');
      }
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
           Recovery Center <StatusBadge variant="danger" label="MUST CALL" size="sm" />
        </h1>
        <p className="body-sm text-text-muted mt-1">Urgent communication failures, no-shows, and outstanding alerts requiring phone dispatch.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-border">
         <button 
           onClick={() => setActiveTab('UNCLAIMED')}
           className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'UNCLAIMED' ? 'border-accent text-accent' : 'border-transparent text-text-muted hover:text-text-primary'}`}
         >
            Unclaimed Bucket ({unclaimed.length})
         </button>
         <button 
           onClick={() => setActiveTab('MY_LIST')}
           className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'MY_LIST' ? 'border-accent text-accent' : 'border-transparent text-text-muted hover:text-text-primary'}`}
         >
            My Call List ({myList.length})
         </button>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          <div className="glass-card p-5 flex flex-col gap-4">
            <Skeleton className="h-16 w-full rounded" />
            <Skeleton className="h-16 w-full rounded" />
          </div>
        ) : activeTab === 'UNCLAIMED' && (
          unclaimed.length === 0 ? (
            <div className="glass-card p-12 text-center text-text-muted">No urgent unclaimed items. Clean inbox.</div>
          ) : (
            unclaimed.map(task => (
              <div key={task.id} className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-status-danger">
                 <div>
                    <div className="flex items-center gap-2 mb-1">
                       <h4 className="text-base font-semibold text-text-primary">{task.patientName}</h4>
                       {task.urgency === 'HIGH' && <AlertTriangle size={14} className="text-status-danger" />}
                       <span className="text-xs text-text-muted font-mono">{task.phone}</span>
                    </div>
                    <p className="text-sm font-medium text-text-secondary">{task.reason}</p>
                    <p className="text-xs text-text-muted mt-1 flex items-center gap-1"><Clock size={11} /> Since {new Date(task.createdAt).toLocaleString()}</p>
                 </div>
                 <button onClick={() => claimTask(task.id)} className="btn-secondary whitespace-nowrap">
                    Claim & Call
                 </button>
              </div>
            ))
          )
        )}

        {activeTab === 'MY_LIST' && (
           myList.length === 0 ? (
            <div className="glass-card p-12 text-center text-text-muted">Your active call list is empty.</div>
          ) : (
            myList.map(task => (
              <div key={task.id} className="glass-card p-4 shadow-glass border-accent/30 bg-accent/5">
                 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                    <div>
                       <h4 className="text-base font-semibold text-text-primary flex items-center gap-2">
                          {task.patientName} <span className="text-xs text-text-muted font-mono bg-surface-3 px-2 py-0.5 rounded">{task.phone}</span>
                       </h4>
                       <p className="text-sm font-medium text-text-secondary mt-1">{task.reason}</p>
                    </div>
                    <button className="btn-primary" onClick={() => window.open(`tel:${task.phone}`)}>
                       <PhoneCall size={14} /> Dial Number
                    </button>
                 </div>
                 <div className="border-t border-border pt-3">
                    <button onClick={() => setLoggingTask(task)} className="text-xs font-semibold text-accent hover:text-accent-soft flex items-center gap-1">
                       Log Outcome <ArrowRight size={12} />
                    </button>
                 </div>
              </div>
            ))
          )
        )}
      </div>

      <Modal open={!!loggingTask} onClose={() => setLoggingTask(null)} title="Log Call Outcome" size="md">
         <div className="space-y-4">
            <div className="p-3 bg-surface-2 rounded border border-border">
               <p className="text-sm font-semibold">{loggingTask?.patientName}</p>
               <p className="text-xs text-text-muted font-mono">{loggingTask?.phone}</p>
            </div>
            
            <div>
               <label className="input-label">Call Notes / Result</label>
               <textarea 
                  className="input-field min-h-[100px]" 
                  placeholder="e.g. Left a voicemail on their secondary number..."
                  value={callNotes}
                  onChange={e => setCallNotes(e.target.value)}
                  autoFocus
               />
            </div>

            <div className="flex gap-3 pt-2">
               <button onClick={() => resolveTask('RESOLVED')} disabled={resolveTaskMutation.isPending} className="btn-primary flex-1 flex justify-center items-center gap-2">
          {resolveTaskMutation.isPending ? <CheckCircle className="animate-spin text-white/50" size={16} /> : <><CheckCircle size={16} /> Recovered / Rescheduled</>}
        </button>
        <button onClick={() => resolveTask('FAILED')} disabled={resolveTaskMutation.isPending} className="btn-secondary text-status-danger border-status-danger/30 hover:bg-status-danger/10 flex-1 flex justify-center items-center gap-2">
          {resolveTaskMutation.isPending ? <AlertTriangle className="animate-spin" size={16} /> : <><AlertTriangle size={16} /> Unreachable / Refused</>}
        </button>
            </div>
         </div>
      </Modal>

    </div>
  );
}
