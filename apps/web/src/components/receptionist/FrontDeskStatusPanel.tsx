'use client';

import { QueueEntry } from '@/hooks/useReceptionistData';
import { QueueChip, StatusBadge } from '../ui/StatusBadge';
import { User, Stethoscope, FileText, ArrowRight, Activity, Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface FrontDeskStatusPanelProps {
  entry: QueueEntry;
  onCaptureVitals?: (entry: QueueEntry) => void;
  onCheckout?: (entry: QueueEntry) => void;
}

export function FrontDeskStatusPanel({ entry, onCaptureVitals, onCheckout }: FrontDeskStatusPanelProps) {
  
  // Logical evaluations based on backend sync
  const needsVitals = !entry.vitalsCaptured && entry.status !== 'COMPLETED' && entry.status !== 'CANCELLED';
  const readyForDoc = entry.consultationReady && entry.status === 'WAITING';
  const needsCheckout = entry.status === 'COMPLETED' && entry.billingStatus !== 'PAID'; 

  return (
    <div className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-accent/30 group">
       {/* Left block: Patient Info + Queue Data */}
       <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-surface-2 border border-border flex flex-col items-center justify-center shrink-0 shadow-glass-sm mt-1">
             <span className="text-[10px] uppercase text-text-muted font-semibold tracking-wider">Queue</span>
             <span className="text-xl font-mono text-accent font-bold tracking-tight">{entry.queueNumber}</span>
          </div>

          <div>
             <h4 className="text-base font-semibold text-text-primary flex items-center gap-2">
                {entry.patientName}
                <QueueChip state={
                  entry.status === 'WAITING' ? 'pending' :
                  entry.status === 'IN_ROOM' ? 'active' :
                  entry.status === 'COMPLETED' ? 'done' : 'failed'
                } />
             </h4>
             <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-text-muted">
                <span className="flex items-center gap-1"><Clock size={11} /> Since {new Date(entry.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                <span className="flex items-center gap-1"><Stethoscope size={11} /> {entry.doctorName}</span>
             </div>
          </div>
       </div>

       {/* Right Block: Status Signals & Quick Actions */}
       <div className="flex flex-col md:items-end gap-2 shrink-0 border-t md:border-t-0 border-border pt-3 md:pt-0">
          
          {/* Signal Indicator Row */}
          <div className="flex items-center gap-2">
             {/* Vitals Node */}
             <div className={clsx("flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-semibold border",
                entry.vitalsCaptured 
                  ? "bg-status-success/10 text-status-success border-status-success/20" 
                  : "bg-status-warning/10 text-status-warning border-status-warning/30"
             )}>
                <Activity size={12} /> {entry.vitalsCaptured ? 'VITALS DONE' : 'WAITING VITALS'}
             </div>
             
             <ArrowRight size={12} className="text-border" />
             
             {/* Doctor Node */}
             <div className={clsx("flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-semibold border",
                entry.status === 'COMPLETED' ? "bg-status-success/10 text-status-success border-status-success/20" :
                entry.status === 'IN_ROOM' ? "bg-status-info/10 text-status-info border-status-info/30" :
                readyForDoc ? "bg-status-success/10 text-status-success border-accent/40 shadow-glow-sm" :
                "bg-surface-3 text-text-muted border-border"
             )}>
                <User size={12} />
                {entry.status === 'COMPLETED' ? 'CONSULT DONE' : entry.status === 'IN_ROOM' ? 'WITH DOCTOR' : readyForDoc ? 'DOC READY' : 'DOC WAITING'}
             </div>
             
             <ArrowRight size={12} className="text-border" />
             
             {/* Billing Node */}
             <div className={clsx("flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-semibold border",
                needsCheckout ? "bg-status-danger/10 text-status-danger border-status-danger/30 shadow-glow-sm shadow-status-danger/20" : "bg-surface-3 text-text-muted border-border"
             )}>
                <FileText size={12} /> {needsCheckout ? 'BILLING PENDING' : 'CLEAR'}
             </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center gap-2 mt-1">
             {needsVitals && onCaptureVitals && (
                <button onClick={() => onCaptureVitals(entry)} className="btn-primary px-3 py-1.5 text-xs h-8">
                  Capture Vitals
                </button>
             )}
             {needsCheckout && onCheckout && (
                <button onClick={() => onCheckout(entry)} className="btn-secondary px-3 py-1.5 text-xs h-8 border-status-danger/40 text-status-danger hover:bg-status-danger-bg">
                   Process Checkout
                </button>
             )}
          </div>
       </div>
    </div>
  );
}
