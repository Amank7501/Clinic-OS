'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Bell, AlertTriangle, CheckCircle, Clock, Search, History } from 'lucide-react';
import { useDoctorData } from '@/hooks/useDoctorData';
import { Skeleton } from '@/components/ui/Skeleton';
import clsx from 'clsx';

export default function DoctorFollowUpReview() {
  const { useDoctorFollowUps } = useDoctorData();
  const { data: followUps, isLoading } = useDoctorFollowUps();

  const [activeTab, setActiveTab] = useState<'PENDING' | 'COMPLETED' | 'MISSED'>('PENDING');

  // Pending = only genuinely actionable SCHEDULED items.
  // NOT_REQUIRED is a closed decision (doctor chose no follow-up), not a pending action.
  const pending = followUps?.filter(f => f.status === 'SCHEDULED') || [];
  const completed = followUps?.filter(f => f.status === 'COMPLETED' || f.status === 'NOT_REQUIRED') || [];
  const missed = followUps?.filter(f => f.status === 'MISSED' || f.status === 'CANCELLED') || [];

  const displayList = activeTab === 'PENDING' ? pending : activeTab === 'COMPLETED' ? completed : missed;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
          Follow-Up Review
        </h1>
        <p className="body-sm text-text-muted mt-1">
          Monitor your patient continuity, MUST_CALL escalations, and receptionist callback outcomes.
        </p>
      </div>

      <div className="flex gap-4 border-b border-border">
         <button 
           onClick={() => setActiveTab('PENDING')}
           className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'PENDING' ? 'border-accent text-accent' : 'border-transparent text-text-muted hover:text-text-primary'}`}
         >
            Pending Actions ({pending.length})
         </button>
         <button 
           onClick={() => setActiveTab('COMPLETED')}
           className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'COMPLETED' ? 'border-status-success text-status-success' : 'border-transparent text-text-muted hover:text-text-primary'}`}
         >
            Completed ({completed.length})
         </button>
         <button 
           onClick={() => setActiveTab('MISSED')}
           className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'MISSED' ? 'border-status-danger text-status-danger' : 'border-transparent text-text-muted hover:text-text-primary'}`}
         >
            Missed / Cancelled ({missed.length})
         </button>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        ) : displayList.length === 0 ? (
          <div className="glass-card p-12 text-center text-text-muted">
            <History size={48} className="mx-auto mb-4 opacity-50" />
            No follow-ups found in this bucket.
          </div>
        ) : (
          displayList.map(f => (
            <Card key={f.id} padding="md" className={clsx("flex flex-col md:flex-row md:items-start justify-between gap-4 border-l-4", 
                f.isMustCall ? "border-l-status-danger" : 
                f.status === 'COMPLETED' ? "border-l-status-success" : 
                f.status === 'MISSED' ? "border-l-status-warning" : 
                "border-l-accent"
            )}>
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-text-primary text-lg">{f.patientName}</h3>
                  <StatusBadge 
                    variant={f.status === 'COMPLETED' ? 'success' : f.status === 'MISSED' ? 'warning' : f.status === 'CANCELLED' ? 'danger' : 'muted'} 
                    label={f.status} 
                    size="sm" 
                  />
                  {f.isMustCall && <StatusBadge variant="danger" label="MUST CALL" size="sm" />}
                  {f.isOverdue && <StatusBadge variant="warning" label="OVERDUE" size="sm" />}
                </div>
                <div className="text-sm font-mono text-text-muted">{f.patientPhone}</div>
                <p className="text-sm text-text-secondary border-l-2 border-border pl-2 mt-2">
                   <strong>Your Notes:</strong> {f.notes || 'No specific notes provided.'}
                </p>
                <div className="text-xs text-text-muted flex items-center gap-1 mt-1">
                   <Clock size={12} /> Scheduled for {new Date(f.scheduledFor).toLocaleDateString()}
                </div>
              </div>

              {/* Receptionist Outcome Visibility */}
              {f.outcomeHistory && f.outcomeHistory.length > 0 && (
                 <div className="bg-surface-2 p-3 rounded-lg border border-border md:w-1/3 space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1"><Bell size={12}/> Callback History</h4>
                    <div className="space-y-2">
                      {f.outcomeHistory.map((outcome: any, idx: number) => (
                        <div key={idx} className="text-xs text-text-secondary border-l border-border pl-2">
                           <div className="font-medium text-text-primary mb-0.5">{outcome.outcome}</div>
                           <div>{outcome.notes}</div>
                           <div className="text-[10px] text-text-muted mt-0.5">{new Date(outcome.timestamp).toLocaleString()} by {outcome.userId}</div>
                        </div>
                      ))}
                    </div>
                 </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
