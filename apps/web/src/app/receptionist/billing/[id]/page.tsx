'use client';

import { useState } from 'react';
import { useBillingData, AdjustmentType, PaymentEntry } from '@/hooks/useBillingData';
import { ShieldCheck, Target, Calculator, FileText, ChevronRight, Lock, UserCheck, AlertCircle, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function ReceptionistBillingWorkspace({ params }: { params: { id: string } }) {
  const appointmentId = params.id;
  const { useInvoiceByAppointment, issueInvoiceMutation, applyAdjustmentMutation, recordPaymentMutation } = useBillingData();
  const { data: invoice, isLoading } = useInvoiceByAppointment(appointmentId);

  // UI State
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [splitPaymentModalOpen, setSplitPaymentModalOpen] = useState(false);

  // Split Payment Form State
  const [cash, setCash] = useState('');
  const [upi, setUpi] = useState('');
  const [card, setCard] = useState('');

  // Structured Adjustment State
  const [adjType, setAdjType] = useState<AdjustmentType>('STAFF_COURTESY');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjApprovedBy, setAdjApprovedBy] = useState('');

  if (isLoading || !invoice) {
     return <div className="p-8 text-center"><Loader2 className="animate-spin mx-auto text-accent" /></div>;
  }

  const isIssued = invoice.status !== 'DRAFT';
  const balanceDue = invoice.balanceDue;

  // Render Immutable Line Items
  const renderLedgerRow = (desc: string, amt: number, isSubtractive = false, meta?: React.ReactNode) => (
     <div className="flex items-center justify-between py-3 border-b border-border/50 text-sm">
        <div className="flex flex-col">
           <span className="font-medium text-text-primary">{desc}</span>
           {meta}
        </div>
        <span className={clsx("font-mono font-medium", isSubtractive ? "text-status-danger" : "text-text-secondary")}>
           {isSubtractive ? '-' : ''}₹{Math.abs(amt).toFixed(2)}
        </span>
     </div>
  );

  const handleApplyAdjustment = () => {
      if (!invoice) return;
      applyAdjustmentMutation.mutate({ 
         invoiceId: invoice.id, 
         payload: { type: adjType, amount: parseFloat(adjAmount), reason: adjReason, approvedBy: adjApprovedBy } 
      }, {
         onSuccess: () => setAdjustmentModalOpen(false)
      });
  };

  const handleRecordPayments = () => {
     if (!invoice) return;
     const payments = [];
     if (cash && parseFloat(cash) > 0) payments.push({ method: 'CASH', amount: parseFloat(cash) });
     if (upi && parseFloat(upi) > 0) payments.push({ method: 'UPI', amount: parseFloat(upi) });
     if (card && parseFloat(card) > 0) payments.push({ method: 'CARD', amount: parseFloat(card) });
     
     recordPaymentMutation.mutate({ invoiceId: invoice.id, payments }, {
        onSuccess: () => setSplitPaymentModalOpen(false),
        onError: (err: any) => {
          import('sonner').then(({ toast }) =>
            toast.error(err?.response?.data?.message || 'Payment failed. Please retry.')
          );
        }
     });
  };

  const currentSplitTotal = (parseFloat(cash||'0') + parseFloat(upi||'0') + parseFloat(card||'0'));
  const remainingInModal = balanceDue - currentSplitTotal;

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      
      {/* Top Meta */}
      <div className="flex items-center justify-between">
         <div>
            <h1 className="heading-2">Billing Workspace</h1>
            <p className="body-sm">{invoice.patientName} • Invoice #{invoice.id.split('-')[0]}</p>
         </div>
         <StatusBadge 
            variant={invoice.status === 'PAID' ? 'success' : invoice.status === 'ISSUED' ? 'warning' : 'info'} 
            label={invoice.status} 
         />
      </div>

      <Card padding="none" className="overflow-hidden">
         {/* Immutable Lock Header */}
         {isIssued && (
            <div className="bg-surface-3 border-b border-border px-6 py-3 flex items-center justify-between">
               <div className="flex items-center gap-2 text-text-muted text-sm font-semibold">
                  <Lock size={14} /> INVOICE LOCKED
               </div>
               <span className="text-[10px] uppercase tracking-wider text-text-muted">Additive corrections only</span>
            </div>
         )}

         {/* Ledger Body */}
         <div className="p-6">
            <h3 className="text-xs uppercase font-bold tracking-wider text-text-muted mb-4 border-b border-border pb-2">Charge Ledger</h3>
            
            {invoice.lineItems.map(li => renderLedgerRow(li.description, li.amount))}
            
            {invoice.adjustments.map(adj => renderLedgerRow(
               adj.type.replace('_', ' '), 
               adj.amount, 
               true, 
               <div className="text-[10px] text-text-muted flex items-center gap-1 mt-1">
                  <UserCheck size={10} /> Approved by {adj.approvedBy} • "{adj.reason}"
               </div>
            ))}

            <div className="mt-6 flex items-center justify-between bg-surface-2 p-4 rounded-xl border border-border">
               <span className="text-base font-semibold text-text-primary">Net Total</span>
               <span className="text-xl font-mono font-bold text-text-primary">₹{invoice.total.toFixed(2)}</span>
            </div>
         </div>

         {/* Payments Body */}
         {invoice.payments.length > 0 && (
            <div className="px-6 py-4 border-t border-border bg-surface-1">
               <h3 className="text-xs uppercase font-bold tracking-wider text-status-success mb-4 flex items-center gap-2">
                  Payment History
               </h3>
               {invoice.payments.map(p => renderLedgerRow(`${p.method} Payment`, p.amount, true, <span className="text-[10px] text-text-muted">{new Date(p.timestamp).toLocaleTimeString()}</span>))}
            </div>
         )}
         
         <div className="p-6 bg-accent/5 border-t border-accent/20 flex items-center justify-between">
            <span className="text-lg font-bold text-accent">Balance Due</span>
            <span className="text-2xl font-mono font-bold text-accent">₹{invoice.balanceDue.toFixed(2)}</span>
         </div>
      </Card>

      {/* Reception Action Buttons */}
      <div className="grid grid-cols-2 gap-4">
         {invoice.status === 'DRAFT' ? (
            <button onClick={() => issueInvoiceMutation.mutate(invoice.id)} className="btn-primary h-14 col-span-2">
               Lock & Issue Invoice
            </button>
         ) : invoice.balanceDue > 0 ? (
            <>
               <button onClick={() => setAdjustmentModalOpen(true)} className="btn-secondary h-12 border-status-warning/30 text-status-warning hover:bg-status-warning-bg">
                  Add Structured Adjustment
               </button>
               <button onClick={() => setSplitPaymentModalOpen(true)} className="btn-primary h-12 shadow-glow-sm shadow-accent/20">
                  Process Split Payment
               </button>
            </>
         ) : (
            <div className="col-span-2 p-4 text-center text-status-success bg-status-success-bg border border-status-success/30 rounded-xl font-bold flex items-center justify-center gap-2">
               <ShieldCheck size={20} /> Invoice Settled
            </div>
         )}
      </div>

      {/* ─── Structured Adjustment Modal ─── */}
      <Modal open={adjustmentModalOpen} onClose={() => setAdjustmentModalOpen(false)} title="Audit-Trailed Adjustment" size="md">
         <div className="space-y-4">
            <div className="p-3 bg-status-warning-bg border border-status-warning/30 text-status-warning text-xs flex items-start gap-2 rounded-lg">
               <AlertCircle size={14} className="shrink-0 mt-0.5" />
               <p>General discounts are disabled. You must categorize this adjustment and provide managerial approval. This is logged to the active owner dashboard.</p>
            </div>

            <div>
               <label className="input-label">Adjustment Type</label>
               <select className="input-field" value={adjType} onChange={(e) => setAdjType(e.target.value as AdjustmentType)}>
                  <option value="STAFF_COURTESY">Staff Courtesy (Free follow-up)</option>
                  <option value="CORRECTION">Ledger Correction</option>
                  <option value="PROMOTIONAL">Promotional Discount</option>
                  <option value="OTHER">Other (specify in reason)</option>
               </select>
            </div>
            
            <div>
               <label className="input-label">Amount to Deduct (₹)</label>
               <input type="number" className="input-field" value={adjAmount} onChange={e => setAdjAmount(e.target.value)} />
            </div>

            <div>
               <label className="input-label">Reason</label>
               <input type="text" className="input-field" placeholder="e.g. Doctor waved fee due to..." value={adjReason} onChange={e => setAdjReason(e.target.value)} />
            </div>

            <div>
               <label className="input-label">Approved By (ID or Name)</label>
               <input type="text" className="input-field" placeholder="e.g. DR_SMITH" value={adjApprovedBy} onChange={e => setAdjApprovedBy(e.target.value)} />
            </div>

            <div className="pt-4 flex justify-end">
               <button onClick={handleApplyAdjustment} disabled={!adjAmount || !adjReason || !adjApprovedBy || applyAdjustmentMutation.isPending} className="btn-primary w-full">
                  {applyAdjustmentMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Log & Apply Adjustment'}
               </button>
            </div>
         </div>
      </Modal>

      {/* ─── Split Payment Modal ─── */}
      <Modal open={splitPaymentModalOpen} onClose={() => setSplitPaymentModalOpen(false)} title="Process Payment" size="md">
         <div className="space-y-5">
            
            <div className="flex items-center justify-between p-4 bg-surface-2 border border-border rounded-lg">
               <span className="text-sm font-semibold">Exact Amount Due</span>
               <span className="text-xl font-mono text-text-primary">₹{balanceDue.toFixed(2)}</span>
            </div>

            <div className="space-y-3">
               <div>
                  <label className="input-label font-bold text-accent mb-1">CASH TENDER (₹)</label>
                  <input type="number" autoFocus placeholder="0.00" className="input-field text-xl font-mono focus:border-accent/50 focus:bg-accent/5" value={cash} onChange={e => setCash(e.target.value)} />
               </div>
               <div>
                  <label className="input-label font-bold text-[#f59e0b] mb-1">UPI TENDER (₹)</label>
                  <input type="number" placeholder="0.00" className="input-field text-xl font-mono focus:border-[#f59e0b]/50 focus:bg-[#f59e0b]/5" value={upi} onChange={e => setUpi(e.target.value)} />
               </div>
               <div>
                  <label className="input-label font-bold text-[#8b5cf6] mb-1">CARD TENDER (₹)</label>
                  <input type="number" placeholder="0.00" className="input-field text-xl font-mono focus:border-[#8b5cf6]/50 focus:bg-[#8b5cf6]/5" value={card} onChange={e => setCard(e.target.value)} />
               </div>
            </div>

            <div className={clsx("p-4 border rounded-lg flex items-center justify-between",
               remainingInModal === 0 ? "bg-status-success-bg border-status-success/40 text-status-success" : 
               remainingInModal < 0 ? "bg-status-danger-bg border-status-danger/40 text-status-danger" : "bg-surface-3 border-border text-text-primary"
            )}>
               <span className="text-sm font-semibold">
                  {remainingInModal === 0 ? 'Fully Covered' : remainingInModal < 0 ? 'Overpayment Error' : 'Target Remaining'}
               </span>
               <span className="text-xl font-mono font-bold">₹{Math.abs(remainingInModal).toFixed(2)}</span>
            </div>

            <div className="pt-2">
               <button 
                  onClick={handleRecordPayments}
                  disabled={currentSplitTotal <= 0 || remainingInModal < 0 || recordPaymentMutation.isPending}
                  className="btn-primary w-full h-12 shadow-glow-sm shadow-accent/20"
               >
                  {recordPaymentMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Record Exact Payment(s)'}
               </button>
            </div>
         </div>
      </Modal>

    </div>
  );
}
