'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { Receipt, AlertTriangle, Printer, MessageSquare, ArrowRight, DollarSign, CheckCircle, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { MetricBlock } from '@/components/ui/MetricBlock';
import { useBillingData, BillingAlert } from '@/hooks/useBillingData';
import { Skeleton } from '@/components/ui/Skeleton';
import { toast } from 'sonner';

// ─── Modal: Generate Invoice ──────────────────────────────────
function GenerateInvoiceModal({ alert, onClose }: { alert: BillingAlert; onClose: () => void }) {
  const router = useRouter();
  const { useBillingData: _unused, ..._ } = { useBillingData: null };
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      // Navigate to the dedicated invoice builder via SPA router to prevent auth loss
      router.push(`/receptionist/billing/${alert.appointmentId || alert.id}`);
    } catch {
      toast.error('Failed to open invoice builder.');
      setLoading(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Generate Invoice"
      subtitle={`For ${alert.patientName}`}
      size="md"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleGenerate} disabled={loading} className="btn-primary flex items-center gap-2">
            {loading ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
            Open Invoice Builder
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="bg-status-danger/5 border border-status-danger/20 rounded-xl p-4 text-sm text-status-danger">
          <p className="font-semibold mb-1">Consultation Completed Without Invoice</p>
          <p className="text-status-danger/80">{alert.description}</p>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-text-muted">Patient</span>
            <span className="text-text-primary font-semibold">{alert.patientName}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-text-muted">Signal Type</span>
            <StatusBadge variant="danger" label="MISSING INVOICE" size="sm" />
          </div>
          <div className="flex justify-between text-sm border-t border-border pt-3">
            <span className="text-text-muted">Action</span>
            <span className="text-text-primary font-semibold">Create & Issue Invoice</span>
          </div>
        </div>

        <p className="text-xs text-text-muted">
          You will be taken to the full Invoice Builder where you can add line items, apply adjustments, and issue the invoice.
        </p>
      </div>
    </Modal>
  );
}

// ─── Modal: Collect Payment ────────────────────────────────────
function CollectPaymentModal({ alert, onClose }: { alert: BillingAlert; onClose: () => void }) {
  const { recordPaymentMutation } = useBillingData();
  const [payments, setPayments] = useState([{ method: 'CASH', amount: alert.amount }]);

  const totalCollecting = payments.reduce((s, p) => s + p.amount, 0);
  const remaining = alert.amount - totalCollecting;

  const updatePayment = (idx: number, field: string, value: any) => {
    setPayments(prev => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  };

  const addSplit = () => setPayments(prev => [...prev, { method: 'CASH', amount: 0 }]);
  const removeSplit = (idx: number) => setPayments(prev => prev.filter((_, i) => i !== idx));

  const handleCollect = () => {
    if (!alert.invoiceId) {
      toast.error('No invoice linked to this alert. Generate an invoice first.');
      return;
    }
    if (totalCollecting <= 0) {
      toast.error('Payment amount must be greater than zero.');
      return;
    }
    recordPaymentMutation.mutate(
      { invoiceId: alert.invoiceId, payments },
      {
        onSuccess: () => { toast.success('Payment recorded.'); onClose(); },
        onError: (err: any) => toast.error(err?.response?.data?.message || 'Payment failed. Please retry.')
      }
    );
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Collect Payment"
      subtitle={`Outstanding balance for ${alert.patientName}`}
      size="md"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleCollect} disabled={recordPaymentMutation.isPending} className="btn-primary flex items-center gap-2">
            {recordPaymentMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
            Confirm ₹{totalCollecting.toFixed(2)} Received
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Balance overview */}
        <div className="flex items-center justify-between bg-surface-2 rounded-xl p-4 border border-border">
          <div>
            <div className="text-xs text-text-muted uppercase tracking-wider mb-1">Outstanding Balance</div>
            <div className="text-3xl font-black text-status-danger">₹{alert.amount.toFixed(2)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-text-muted uppercase tracking-wider mb-1">Remaining After</div>
            <div className={clsx("text-2xl font-bold", remaining <= 0 ? "text-status-success" : "text-status-warning")}>
              ₹{Math.max(0, remaining).toFixed(2)}
            </div>
          </div>
        </div>

        {/* Payment splits */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-text-primary">Payment Method(s)</h4>
            <button onClick={addSplit} className="text-xs text-accent hover:underline">+ Add Split</button>
          </div>

          {payments.map((p, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <select
                value={p.method}
                onChange={e => updatePayment(idx, 'method', e.target.value)}
                className="input-field flex-1 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
              </select>
              <input
                type="number"
                value={p.amount}
                min={0}
                step={0.01}
                onChange={e => updatePayment(idx, 'amount', parseFloat(e.target.value) || 0)}
                className="input-field w-32 text-sm text-right"
              />
              {payments.length > 1 && (
                <button onClick={() => removeSplit(idx)} className="text-status-danger hover:opacity-80 text-xs px-1">✕</button>
              )}
            </div>
          ))}
        </div>

        {remaining > 0.01 && (
          <p className="text-xs text-status-warning bg-status-warning/10 border border-status-warning/20 rounded-lg px-3 py-2">
            ⚠ Partial payment. ₹{remaining.toFixed(2)} will remain outstanding.
          </p>
        )}
        {remaining <= 0 && totalCollecting > 0 && (
          <p className="text-xs text-status-success bg-status-success/10 border border-status-success/20 rounded-lg px-3 py-2">
            ✓ Full balance will be cleared on confirmation.
          </p>
        )}
      </div>
    </Modal>
  );
}

// ─── Modal: Print Fallback ─────────────────────────────────────
function PrintFallbackModal({ alert, onClose }: { alert: BillingAlert; onClose: () => void }) {
  const [printed, setPrinted] = useState(false);

  const handlePrint = () => {
    window.print();
    setPrinted(true);
    toast.success('Print initiated. Mark as delivered manually after handoff.');
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Print Fallback"
      subtitle={`WhatsApp delivery failed for ${alert.patientName}`}
      size="sm"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary">{printed ? 'Close' : 'Skip'}</button>
          {!printed && (
            <button onClick={handlePrint} className="btn-primary flex items-center gap-2">
              <Printer size={15} /> Print Now
            </button>
          )}
          {printed && (
            <button onClick={onClose} className="btn-primary flex items-center gap-2 bg-status-success hover:bg-status-success/80">
              <CheckCircle size={15} /> Mark Delivered
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="bg-status-warning/5 border border-status-warning/20 rounded-xl p-4 text-sm">
          <p className="font-semibold text-status-warning mb-1">WhatsApp Delivery Failed</p>
          <p className="text-text-secondary">{alert.description}</p>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-text-muted">Patient</span>
            <span className="text-text-primary font-semibold">{alert.patientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Fallback Method</span>
            <span className="text-text-primary font-semibold">Physical Print + Handoff</span>
          </div>
        </div>

        {printed && (
          <div className="bg-status-success/10 border border-status-success/20 rounded-xl p-3 text-sm text-status-success font-semibold flex items-center gap-2">
            <CheckCircle size={16} /> Print sent. Confirm physical handoff below.
          </div>
        )}
      </div>
    </Modal>
  );
}

// ─── Tier Section Header ──────────────────────────────────────
function TierHeader({ label, count, color, urgent }: { label: string; count: number; color: string; urgent?: boolean }) {
  if (count === 0) return null;
  return (
    <div className={clsx(
      'flex items-center gap-2 px-5 py-2.5 border-b border-border',
      urgent ? 'bg-status-danger/5' : 'bg-surface-2'
    )}>
      <span className={clsx('w-2 h-2 rounded-full shrink-0', color)} />
      <span className="text-xs font-bold uppercase tracking-widest text-text-muted">
        {label}
      </span>
      <span className={clsx(
        'ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full border',
        urgent ? 'bg-status-danger-bg text-status-danger border-status-danger/20' : 'bg-surface-3 text-text-muted border-border'
      )}>
        {count}
      </span>
      {urgent && <span className="text-[10px] text-status-danger font-semibold animate-pulse">PRIORITY</span>}
    </div>
  );
}

// ─── Single alert row (shared by all tiers) ───────────────────
function AlertRow({ alert, onAction }: {
  alert: BillingAlert;
  onAction: (type: 'payment' | 'invoice' | 'print', alert: BillingAlert) => void;
}) {
  return (
    <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors hover:bg-surface-2 group">
      <div className="flex items-start gap-3">
        <div className={clsx(
          'w-10 h-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border',
          alert.type === 'MISSING_INVOICE' ? 'bg-status-danger/10 border-status-danger/30 text-status-danger' :
          alert.type === 'DELIVERY_FAILED'  ? 'bg-status-warning/10 border-status-warning/30 text-status-warning' :
          'bg-status-danger-bg border-status-danger/20 text-status-danger'
        )}>
          {alert.type === 'MISSING_INVOICE' && <Receipt size={18} />}
          {alert.type === 'DELIVERY_FAILED'  && <MessageSquare size={18} />}
          {alert.type === 'UNPAID_PRIOR'     && <AlertTriangle size={18} />}
          {alert.type === 'PARTIAL_PAYMENT'  && <DollarSign size={18} />}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-text-primary text-sm">{alert.patientName}</h4>
            <StatusBadge
              variant={
                alert.type === 'DELIVERY_FAILED' ? 'warning' :
                alert.type === 'PARTIAL_PAYMENT' ? 'warning' : 'danger'
              }
              label={
                alert.type === 'PARTIAL_PAYMENT' ? 'PARTIAL' :
                alert.type === 'UNPAID_PRIOR' ?
                  (alert.invoiceStatus === 'DRAFT' ? 'CHECKOUT INCOMPLETE' : 'UNPAID') :
                alert.type.replace(/_/g, ' ')
              }
              size="sm"
            />
          </div>
          <p className="text-sm font-medium text-text-secondary mt-1">{alert.description}</p>
          <p className="text-[10px] text-text-muted mt-0.5">
            {new Date(alert.timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>

      {/* Real actions — no window.alert() */}
      <div className="flex items-center gap-2 md:opacity-0 group-hover:opacity-100 transition-opacity">
        {alert.type === 'DELIVERY_FAILED' && (
          <button
            className="btn-secondary text-xs h-8 px-3 flex items-center gap-1"
            onClick={() => onAction('print', alert)}
          >
            <Printer size={14} /> Print Fallback
          </button>
        )}
        {(alert.type === 'UNPAID_PRIOR' || alert.type === 'PARTIAL_PAYMENT') && (
          <button
            className="btn-danger text-xs h-8 px-3 flex items-center gap-1"
            onClick={() => onAction('payment', alert)}
          >
            <DollarSign size={14} /> Collect ₹{alert.amount.toFixed(2)}
          </button>
        )}
        {alert.type === 'MISSING_INVOICE' && (
          <button
            className="btn-primary text-xs h-8 px-3 flex items-center gap-1"
            onClick={() => onAction('invoice', alert)}
          >
            Checkout <ArrowRight size={12} className="ml-0.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────
type ModalState =
  | { type: 'invoice'; alert: BillingAlert }
  | { type: 'payment'; alert: BillingAlert }
  | { type: 'print'; alert: BillingAlert }
  | null;

export default function BillingQueue() {
  const { useBillingSignals } = useBillingData();
  const { data: alerts, isLoading } = useBillingSignals();
  const [activeModal, setActiveModal] = useState<ModalState>(null);

  const todayStr = new Date().toDateString();

  // ── Priority Tier Grouping ──────────────────────────────────────
  // Tier 1: WAITING AT DESK — today's MISSING_INVOICE (no invoice at all yet)
  const waitingAtDesk = alerts?.filter(
    a => a.type === 'MISSING_INVOICE' && new Date(a.timestamp).toDateString() === todayStr
  ) ?? [];
  // Tier 2: INCOMPLETE CHECKOUT — today's DRAFT/ISSUED invoices opened but payment abandoned
  const incompleteToday = alerts?.filter(
    a => a.type === 'UNPAID_PRIOR' && new Date(a.timestamp).toDateString() === todayStr
  ) ?? [];
  // Tier 3: PARTIAL PAYMENT — any date, some money received but balance remains
  const partialPayments = alerts?.filter(a => a.type === 'PARTIAL_PAYMENT') ?? [];
  // Tier 4: OLD UNPAID DUES — older UNPAID_PRIOR
  const oldDues = alerts?.filter(
    a => a.type === 'UNPAID_PRIOR' && new Date(a.timestamp).toDateString() !== todayStr
  ) ?? [];
  // Tier 5: OLD MISSING INVOICES — historical, lower priority
  const oldMissingInvoices = alerts?.filter(
    a => a.type === 'MISSING_INVOICE' && new Date(a.timestamp).toDateString() !== todayStr
  ) ?? [];
  // Tier 6: DELIVERY FAILED
  const failedDeliveries = alerts?.filter(a => a.type === 'DELIVERY_FAILED') ?? [];

  // Active today = all three urgent-today types
  const activeTodayCount = waitingAtDesk.length + incompleteToday.length;
  const totalDues = alerts?.reduce((sum, a) => sum + (a.amount || 0), 0) || 0;

  const handleAction = (type: 'payment' | 'invoice' | 'print', alert: BillingAlert) => {
    setActiveModal({ type, alert });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="heading-1">Billing Queue</h1>
          <p className="body-sm text-text-muted mt-1">Live checkout friction points and revenue leaks — sorted by urgency.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricBlock label="Active at Desk Today" value={activeTodayCount} icon={Receipt} accentColor="#ef4444" delta={0} deltaLabel="immediate action" />
        <MetricBlock label="Partial Payments" value={partialPayments.length} icon={DollarSign} accentColor="#f59e0b" />
        <MetricBlock label="Total Dues" value={`₹${totalDues.toFixed(2)}`} icon={AlertTriangle} accentColor="#ef4444" />
      </div>

      <Card padding="none" className="mt-8">
        <div className="p-5 border-b border-border">
          <h3 className="heading-3">Actionable Queue</h3>
          <p className="text-xs text-text-muted mt-1">Patients at desk shown first. No incomplete billing is hidden.</p>
        </div>
        <div className="divide-y divide-border">
          {isLoading ? (
            <div className="p-5 flex flex-col gap-4">
              <Skeleton className="h-16 w-full rounded" />
              <Skeleton className="h-16 w-full rounded" />
              <Skeleton className="h-16 w-full rounded" />
            </div>
          ) : (
            <>
              {/* Tier 1: No invoice at all — patient never checked out */}
              <TierHeader label="Waiting at Desk — No Invoice" count={waitingAtDesk.length} color="bg-status-danger" urgent />
              {waitingAtDesk.map(alert => (
                <AlertRow key={alert.id} alert={alert} onAction={handleAction} />
              ))}

              {/* Tier 2: Checkout opened, payment abandoned */}
              <TierHeader label="Incomplete Checkout Today" count={incompleteToday.length} color="bg-status-danger" urgent />
              {incompleteToday.map(alert => (
                <AlertRow key={alert.id} alert={alert} onAction={handleAction} />
              ))}

              {/* Tier 3: Partial payment received — still needs collection */}
              <TierHeader label="Partial Payment — Balance Due" count={partialPayments.length} color="bg-status-warning" />
              {partialPayments.map(alert => (
                <AlertRow key={alert.id} alert={alert} onAction={handleAction} />
              ))}

              {/* Tier 4: Old unpaid dues */}
              <TierHeader label="Old Unpaid Dues" count={oldDues.length} color="bg-text-muted" />
              {oldDues.map(alert => (
                <AlertRow key={alert.id} alert={alert} onAction={handleAction} />
              ))}

              {/* Tier 5: Historical missing invoices */}
              <TierHeader label="Historical — Missing Invoices" count={oldMissingInvoices.length} color="bg-text-muted" />
              {oldMissingInvoices.map(alert => (
                <AlertRow key={alert.id} alert={alert} onAction={handleAction} />
              ))}

              {/* Tier 6: Delivery failures */}
              <TierHeader label="WhatsApp Delivery Failed" count={failedDeliveries.length} color="bg-status-warning" />
              {failedDeliveries.map(alert => (
                <AlertRow key={alert.id} alert={alert} onAction={handleAction} />
              ))}

              {(alerts?.length ?? 0) === 0 && (
                <div className="p-8 text-center text-sm text-text-muted">No pending billing signals. All clear.</div>
              )}
            </>
          )}
        </div>
      </Card>

      {/* Modal portal */}
      {activeModal?.type === 'invoice' && (
        <GenerateInvoiceModal alert={activeModal.alert} onClose={() => setActiveModal(null)} />
      )}
      {activeModal?.type === 'payment' && (
        <CollectPaymentModal alert={activeModal.alert} onClose={() => setActiveModal(null)} />
      )}
      {activeModal?.type === 'print' && (
        <PrintFallbackModal alert={activeModal.alert} onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
}

