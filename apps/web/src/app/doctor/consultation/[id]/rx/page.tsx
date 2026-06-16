'use client';

import { useState } from 'react';
import { useDoctorData } from '@/hooks/useDoctorData';
import { Plus, Trash2, Pill, Activity, Smartphone, Loader2 } from 'lucide-react';

interface RxItem {
  id: string;
  name: string;
  dosage: string;
  duration: string;
  frequency: string;
  instructions: string;
}

export default function PrescriptionBuilder({ params }: { params: { id: string } }) {
  const queueId = params.id;
  const { useConsultationContext, generatePrescriptionMutation } = useDoctorData();
  const { data, isLoading } = useConsultationContext(queueId);

  const draft = data?.draft;
  const [items, setItems] = useState<RxItem[]>([
    { id: '1', name: '', dosage: '', duration: '', frequency: '', instructions: '' }
  ]);
  // When Rx already signed, show confirmation instead of a blank table on reopen
  const [revising, setRevising] = useState(false);

  const addItem = () => {
    setItems([...items, { id: Date.now().toString(), name: '', dosage: '', duration: '', frequency: '', instructions: '' }]);
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
  };

  const updateItem = (id: string, field: keyof RxItem, value: string) => {
    setItems(items.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, id: string, nextField?: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (nextField) {
        document.getElementById(`rx_${id}_${nextField}`)?.focus();
      } else {
        addItem();
      }
    }
  };

  const handleFinalize = () => {
    const validItems = items
      .filter(i => i.name.trim().length > 0)
      .map(i => ({
        medicineName: i.name,
        dosage: i.dosage,
        frequency: i.frequency,
        duration: i.duration,
        instructions: i.instructions
      }));
    generatePrescriptionMutation.mutate({ queueId, items: validItems }, {
      onSuccess: () => setRevising(false),
    });
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h2 className="heading-2 flex items-center gap-2"><Pill size={20} className="text-accent" /> Prescription Builder</h2>
          <p className="body-sm mt-1">Press <strong>Enter</strong> to jump to the next field. Empty rows will be ignored.</p>
        </div>

        <div className="flex items-center gap-3">
          {draft?.prescriptionGenerated ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-surface-2 shadow-glass-sm">
              <Smartphone size={14} className={draft.deliveryStatus === 'DELIVERED' ? 'text-status-success' : draft.deliveryStatus === 'FAILED' ? 'text-status-danger' : 'text-status-warning'} />
              <span className="text-xs font-semibold">
                {draft.deliveryStatus === 'DELIVERED' ? 'Sent via WA' :
                 draft.deliveryStatus === 'FAILED' ? 'WA Failed (Print Required)' : 'Sending WA...'}
              </span>
            </div>
          ) : (
            <span className="text-xs text-text-muted italic border px-2 py-1 rounded bg-surface-2 border-border">No Rx Generated</span>
          )}
        </div>
      </div>

      {/* Signed Confirmation Guard */}
      {isLoading ? (
        <div className="glass-card p-8 text-center text-text-muted text-sm animate-pulse">Loading prescription data...</div>
      ) : draft?.prescriptionGenerated && !revising ? (
        <div className="glass-card p-8 flex flex-col items-center gap-4 border-status-success/30 bg-status-success/5 text-center">
          <div className="w-14 h-14 rounded-full bg-status-success/20 flex items-center justify-center">
            <Activity size={28} className="text-status-success" />
          </div>
          <div>
            <p className="text-base font-semibold text-text-primary">Prescription Signed</p>
            <p className="text-sm text-text-muted mt-1">The prescription has been generated and sent to the patient via WhatsApp.</p>
          </div>
          <button onClick={() => setRevising(true)} className="btn-secondary text-xs mt-2">
            Revise Prescription
          </button>
        </div>
      ) : (
        <>
          {/* Rx Item Table */}
          <div className="glass-card overflow-hidden">
            <div className="grid grid-cols-12 gap-px bg-border border-b border-border text-[10px] uppercase tracking-wider font-semibold text-text-muted">
              <div className="col-span-4 bg-surface-2 p-3">Medicine Name</div>
              <div className="col-span-2 bg-surface-2 p-3">Dosage</div>
              <div className="col-span-2 bg-surface-2 p-3">Frequency</div>
              <div className="col-span-2 bg-surface-2 p-3">Duration</div>
              <div className="col-span-2 bg-surface-2 p-3 text-center">Action</div>
            </div>

            <div className="divide-y divide-border bg-surface-1">
              {items.map((item, index) => (
                <div key={item.id} className="grid grid-cols-12 gap-px focus-within:bg-accent/5 transition-colors">
                  <div className="col-span-4 p-2">
                    <input
                      id={`rx_${item.id}_name`}
                      autoFocus={index === 0}
                      placeholder="e.g. Amoxicillin 500mg"
                      value={item.name}
                      onChange={e => updateItem(item.id, 'name', e.target.value)}
                      onKeyDown={e => onKeyDown(e, item.id, 'dosage')}
                      className="w-full bg-transparent text-sm text-text-primary px-2 py-1.5 outline-none placeholder:text-text-muted/40"
                    />
                  </div>
                  <div className="col-span-2 p-2">
                    <input
                      id={`rx_${item.id}_dosage`}
                      placeholder="e.g. 1 Tablet"
                      value={item.dosage}
                      onChange={e => updateItem(item.id, 'dosage', e.target.value)}
                      onKeyDown={e => onKeyDown(e, item.id, 'freq')}
                      className="w-full bg-transparent text-sm text-text-primary px-2 py-1.5 outline-none placeholder:text-text-muted/40"
                    />
                  </div>
                  <div className="col-span-2 p-2 border-l border-border/50">
                    <input
                      id={`rx_${item.id}_freq`}
                      placeholder="e.g. 1-0-1"
                      value={item.frequency}
                      onChange={e => updateItem(item.id, 'frequency', e.target.value)}
                      onKeyDown={e => onKeyDown(e, item.id, 'duration')}
                      className="w-full bg-transparent text-sm text-text-primary px-2 py-1.5 outline-none font-mono placeholder:text-text-muted/40"
                    />
                  </div>
                  <div className="col-span-2 p-2 border-l border-border/50">
                    <input
                      id={`rx_${item.id}_duration`}
                      placeholder="e.g. 5 Days"
                      value={item.duration}
                      onChange={e => updateItem(item.id, 'duration', e.target.value)}
                      onKeyDown={e => onKeyDown(e, item.id)}
                      className="w-full bg-transparent text-sm text-text-primary px-2 py-1.5 outline-none placeholder:text-text-muted/40"
                    />
                  </div>
                  <div className="col-span-2 p-2 border-l border-border/50 flex items-center justify-center">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 text-text-muted hover:text-status-danger rounded hover:bg-status-danger/10 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {/* Instructions Sub-row */}
                  {item.name.length > 0 && (
                    <div className="col-span-12 p-2 bg-surface-2/30 border-t border-border/50 flex items-center gap-2">
                      <Activity size={12} className="text-text-muted shrink-0 ml-2" />
                      <input
                        placeholder="Special instructions (e.g. Take after meals or with plenty of water)..."
                        value={item.instructions}
                        onChange={e => updateItem(item.id, 'instructions', e.target.value)}
                        className="w-full bg-transparent text-xs text-text-secondary px-1 outline-none"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="p-3 border-t border-border bg-surface-2 flex items-center justify-between">
              <button onClick={addItem} className="btn-ghost text-xs">
                <Plus size={14} className="text-accent" /> Add Medication Row
              </button>
              <button
                onClick={handleFinalize}
                disabled={items.filter(i => i.name.trim().length > 0).length === 0 || generatePrescriptionMutation.isPending}
                className="btn-primary text-xs"
              >
                {generatePrescriptionMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Sign & Generate Prescription'}
              </button>
            </div>
          </div>

          {/* Quick Templates */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-3">Quick Templates</h4>
            <div className="flex gap-2">
              <button onClick={() => {
                const newItems = [...items];
                newItems[newItems.length - 1] = { id: Date.now().toString(), name: 'Amoxicillin 500mg', dosage: '1 Tablet', frequency: '1-0-1', duration: '5 Days', instructions: 'Take after food.' };
                setItems([...newItems, { id: 'next', name: '', dosage: '', duration: '', frequency: '', instructions: '' }]);
              }} className="px-3 py-1.5 text-xs text-text-secondary border border-border rounded-lg bg-surface-2 hover:bg-surface-3 transition-colors">
                + Antibiotic Course
              </button>
              <button onClick={() => {
                const newItems = [...items];
                newItems[newItems.length - 1] = { id: Date.now().toString(), name: 'Paracetamol 500mg', dosage: '1 Tablet', frequency: 'SOS', duration: '3 Days', instructions: 'Take only if fever exceeds 100F.' };
                setItems([...newItems, { id: 'next', name: '', dosage: '', duration: '', frequency: '', instructions: '' }]);
              }} className="px-3 py-1.5 text-xs text-text-secondary border border-border rounded-lg bg-surface-2 hover:bg-surface-3 transition-colors">
                + SOS Fever
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
