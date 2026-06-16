'use client';

import { useState, useEffect } from 'react';
import { useDoctorData } from '@/hooks/useDoctorData';
import { CalendarClock, CheckCircle, ShieldAlert, AlertTriangle, AlertCircle, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';

export default function ConsultationCompletionPage({ params }: { params: { id: string } }) {
  const queueId = params.id;
  const router = useRouter();
  const { useConsultationContext, setFollowUpIntentMutation, completeConsultationMutation } = useDoctorData();
  const { data } = useConsultationContext(queueId);
  const draft = data?.draft;

  // Local state for the form so we don't spam the DB on every keystroke
  const [intent, setIntent] = useState<'REQUIRED' | 'NOT_REQUIRED' | null>(null);
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState('NORMAL');

  // Sync draft to local state on load or successful save
  useEffect(() => {
    if (draft) {
      setIntent(draft.followUpIntent || null);
      setDate(draft.followUpDate ? new Date(draft.followUpDate).toISOString().split('T')[0] : '');
      setReason(draft.followUpReason || '');
      setPriority(draft.priority || 'NORMAL');
    }
  }, [draft?.followUpIntent, draft?.followUpDate, draft?.followUpReason, draft?.priority]);

  // Compute Guardrails Status
  const missingIntent = intent === null;
  const missingPrescription = !draft?.prescriptionGenerated;
  // REQUIRED path: date AND reason are mandatory
  const requireMissingData = intent === 'REQUIRED' && (!date || !reason);
  // NOT_REQUIRED path: justification is genuinely optional — never blocks save
  // (label in the UI says "Optional / Brief" and we honor that)

  const normalizedDraftDate = draft?.followUpDate ? new Date(draft.followUpDate).toISOString().split('T')[0] : '';
  const isFormDirty = 
    intent !== (draft?.followUpIntent || null) || 
    (intent === 'REQUIRED' && date !== normalizedDraftDate) || 
    reason !== (draft?.followUpReason || '') || 
    (intent === 'REQUIRED' && priority !== (draft?.priority || 'NORMAL'));
    
  // canSaveIntent: intent selected + REQUIRED fields filled (NOT_REQUIRED never requires justification)
  const canSaveIntent = intent !== null && !requireMissingData;
  // canComplete: intent saved, form is in sync with DB (not dirty), and intent was actually chosen
  const canComplete = !missingIntent && !isFormDirty && !requireMissingData;

  const handleSaveIntent = () => {
     setFollowUpIntentMutation.mutate({
        queueId,
        payload: {
           followUpIntent: intent,
           followUpDate: intent === 'REQUIRED' ? date : undefined,
           priority: intent === 'REQUIRED' ? priority : undefined,
           followUpReason: reason
        }
     });
  };

  const handleComplete = () => {
     completeConsultationMutation.mutate(queueId, {
        onSuccess: () => router.push('/doctor/dashboard')
     });
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-8">
      
      <div>
         <h2 className="heading-2 flex items-center gap-2">Follow-Up Decision</h2>
         <p className="body-sm mt-1">Medico-legal requirement. You must capture your explicit intent for the patient's next steps.</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
         <button 
            onClick={() => { setIntent('REQUIRED'); setReason(''); }}
            className={clsx("p-6 text-left rounded-xl border-2 transition-all flex flex-col gap-2", 
               intent === 'REQUIRED' ? "bg-accent/10 border-accent shadow-glow-sm" : "bg-surface-2 border-border hover:border-accent/40"
            )}
         >
            <CalendarClock size={24} className={intent === 'REQUIRED' ? "text-accent" : "text-text-muted"} />
            <h3 className="text-lg font-semibold text-text-primary">Follow-Up Required</h3>
            <p className="text-sm text-text-muted">Schedule a future visit or phone call check-in.</p>
         </button>

         <button 
            onClick={() => { setIntent('NOT_REQUIRED'); setReason(''); setDate(''); }}
             className={clsx("p-6 text-left rounded-xl border-2 transition-all flex flex-col gap-2", 
               intent === 'NOT_REQUIRED' ? "bg-status-success/10 border-status-success shadow-glow-sm" : "bg-surface-2 border-border hover:border-status-success/40"
            )}
         >
            <CheckCircle size={24} className={intent === 'NOT_REQUIRED' ? "text-status-success" : "text-text-muted"} />
            <h3 className="text-lg font-semibold text-text-primary">No Follow-Up Needed</h3>
            <p className="text-sm text-text-muted">Treatment plan complete. No return visit needed immediately.</p>
         </button>
      </div>

      {intent === 'REQUIRED' && (
         <Card className="space-y-4 animate-fade-in border-accent/30 bg-surface-1">
            {/* ── Quick-select date presets ── */}
            <div>
               <label className="input-label mb-2">Quick Presets</label>
               <div className="flex flex-wrap gap-2">
                  {[
                    { label: '7 days',  days: 7  },
                    { label: '14 days', days: 14 },
                    { label: '1 month', days: 30 },
                    { label: '3 months', days: 90 },
                  ].map(({ label, days }) => {
                    const d = new Date();
                    d.setDate(d.getDate() + days);
                    const val = d.toISOString().split('T')[0];
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setDate(val)}
                        className={clsx(
                          'px-3 py-1 rounded-full text-xs font-semibold border transition-all',
                          date === val
                            ? 'bg-accent text-white border-accent'
                            : 'bg-surface-2 border-border text-text-muted hover:border-accent/60 hover:text-text-primary'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
               </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="input-label">Recommended Date / Timeline</label>
                  <input type="date" className="input-field" value={date} onChange={e => setDate(e.target.value)} />
               </div>
               <div>
                  <label className="input-label">Priority</label>
                  <select className="input-field" value={priority} onChange={e => setPriority(e.target.value as any)}>
                     <option value="NORMAL">Normal</option>
                     <option value="PRIORITY">Priority (Staff monitors tightly)</option>
                     <option value="MUST_CALL">Must Call (Escalated to Reception Dash)</option>
                  </select>
               </div>
               <div className="col-span-2">
                  <label className="input-label">Clinical Reason for Follow-Up</label>
                  <input type="text" placeholder="e.g. Check for persistent inflammation..." className="input-field" value={reason} onChange={e => setReason(e.target.value)} />
               </div>
            </div>
         </Card>
      )}

      {intent === 'NOT_REQUIRED' && (
         <Card className="space-y-4 animate-fade-in border-status-success/30 bg-surface-1">
             <div className="col-span-2">
               <label className="input-label">Justification (Optional / Brief)</label>
               <input type="text" placeholder="e.g. Condition resolved. PRN only." className="input-field" value={reason} onChange={e => setReason(e.target.value)} />
            </div>
         </Card>
      )}

      {/* Save Intent state action */}
      {intent && isFormDirty && (
         <div className="flex justify-end pt-2">
            <button onClick={handleSaveIntent} disabled={!canSaveIntent || setFollowUpIntentMutation.isPending} className="btn-secondary">
               {setFollowUpIntentMutation.isPending ? 'Logging Intent...' : 'Save Decision'}
            </button>
         </div>
      )}

      <div className="border-t border-border mt-8 pt-8" />

      {/* ─── Completion Guardrails ─── */}
      <div className="space-y-4">
         <h2 className="heading-2 flex items-center gap-2"><ShieldAlert size={20} className="text-text-muted" /> Ready to Complete?</h2>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={clsx("p-4 rounded-lg flex items-center gap-3 border", missingIntent ? "bg-status-danger/10 border-status-danger/30 text-status-danger" : "bg-status-success/10 border-status-success/30 text-status-success")}>
               {missingIntent ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
               <div>
                  <p className="text-sm font-semibold">Follow-Up Decision</p>
                  <p className="text-[10px] opacity-80 mt-0.5">{missingIntent ? 'Required before completion' : 'Decision captured'}</p>
               </div>
            </div>

            <div className={clsx("p-4 rounded-lg flex items-center gap-3 border", missingPrescription ? "bg-status-warning/10 border-status-warning/30 text-status-warning" : "bg-status-success/10 border-status-success/30 text-status-success")}>
               {missingPrescription ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
               <div>
                  <p className="text-sm font-semibold">Prescription Generated</p>
                  <p className="text-[10px] opacity-80 mt-0.5">{missingPrescription ? 'No Rx found (Optional but recommended)' : 'Rx successfully signed'}</p>
               </div>
            </div>
         </div>

         <div className="pt-4 flex justify-end">
            <button 
              onClick={handleComplete}
              disabled={!canComplete || completeConsultationMutation.isPending}
              className="btn-primary w-full md:w-auto md:px-12 h-12 text-base shadow-glow-sm shadow-accent/20"
            >
               {completeConsultationMutation.isPending ? <Loader2 size={18} className="animate-spin" /> : 'Complete & Send to Billing'}
            </button>
         </div>
      </div>
      
    </div>
  );
}
