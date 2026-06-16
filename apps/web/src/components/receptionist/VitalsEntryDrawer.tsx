'use client';

import { useState, useRef, useEffect } from 'react';
import { Drawer } from '../ui/Drawer';
import { Activity, Loader2, Info } from 'lucide-react';
import { useReceptionistData } from '@/hooks/useReceptionistData';
import { QueueEntry, VitalsPreview } from '@/hooks/useReceptionistData';

interface VitalsEntryDrawerProps {
  open: boolean;
  onClose: () => void;
  queueEntry: QueueEntry | null;
}

export function VitalsEntryDrawer({ open, onClose, queueEntry }: VitalsEntryDrawerProps) {
  const { saveVitalsMutation } = useReceptionistData();
  const firstInputRef = useRef<HTMLInputElement>(null);

  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [pulse, setPulse] = useState('');
  const [temp, setTemp] = useState('');
  const [weight, setWeight] = useState('');
  const [notes, setNotes] = useState('');

  // Auto-focus and prefill on open
  useEffect(() => {
    if (open) {
      if (queueEntry?.vitalsPreview) {
        const vp = queueEntry.vitalsPreview as any;
        if (vp.bp) {
          const parts = vp.bp.split('/');
          setBpSys(parts[0] || '');
          setBpDia(parts[1] || '');
        } else {
          setBpSys(''); setBpDia('');
        }
        setPulse(vp.pulse ? String(vp.pulse) : '');
        setTemp(vp.temp ? String(vp.temp) : '');
        setWeight(vp.weight ? String(vp.weight) : '');
        setNotes(vp.notes || '');
      } else {
        setBpSys(''); setBpDia(''); setPulse(''); setTemp(''); setWeight(''); setNotes('');
      }
      setTimeout(() => firstInputRef.current?.focus(), 100);
    } else {
      setBpSys(''); setBpDia(''); setPulse(''); setTemp(''); setWeight(''); setNotes('');
    }
  }, [open, queueEntry]);

  // Handle Enter key wrapping
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, nextId?: string, isSubmit?: boolean) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isSubmit) {
        handleSubmit();
      } else if (nextId) {
        document.getElementById(nextId)?.focus();
      }
    }
  };

  const handleSubmit = () => {
    if (!queueEntry) return;

    const vp = queueEntry.vitalsPreview as any;
    
    saveVitalsMutation.mutate({
      queueId: queueEntry.id,
      payload: {
        vitalsId: vp?.id || undefined,
        bloodPressure: bpSys && bpDia ? `${bpSys}/${bpDia}` : undefined,
        pulse: pulse ? parseInt(pulse) : undefined,
        temperature: temp ? parseFloat(temp) : undefined,
        weight: weight ? parseFloat(weight) : undefined,
        notes: notes || undefined,
      }
    }, {
      onSuccess: () => onClose()
    });
  };

  if (!queueEntry) return null;

  return (
    <Drawer 
      open={open} 
      onClose={onClose} 
      title="Capture Vitals" 
      subtitle={`Queue #${queueEntry.queueNumber} - ${queueEntry.patientName}`}
      width="400px"
      footer={
        <div className="w-full flex gap-3">
          <button onClick={onClose} className="btn-secondary flex-1">Skip for now</button>
          <button 
             onClick={handleSubmit} 
             disabled={saveVitalsMutation.isPending} 
             className="btn-primary flex-1 shadow-glow-sm shadow-accent/20"
          >
             {saveVitalsMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Save & Mark Ready (Enter)'}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex items-start gap-3 p-3 bg-status-info-bg border border-status-info/20 rounded-lg text-status-info">
          <Info size={16} className="shrink-0 mt-0.5" />
          <p className="text-xs">
            Capturing vitals will instantly set <strong className="font-mono">consultationReady: true</strong>. The doctor will see this patient is ready.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Blood Pressure */}
          <div className="col-span-2 space-y-2">
            <label className="input-label flex items-center gap-2 text-text-primary"><Activity size={12} className="text-status-danger" /> Blood Pressure (mmHg)</label>
            <div className="flex items-center gap-2">
              <input 
                id="v_bpSys"
                ref={firstInputRef}
                type="number" 
                placeholder="120" 
                className="input-field text-center py-3 text-lg font-mono" 
                value={bpSys} onChange={e => setBpSys(e.target.value)}
                onKeyDown={e => onKeyDown(e, 'v_bpDia')}
              />
              <span className="text-text-muted text-xl font-light">/</span>
              <input 
                id="v_bpDia"
                type="number" 
                placeholder="80" 
                className="input-field text-center py-3 text-lg font-mono"
                value={bpDia} onChange={e => setBpDia(e.target.value)}
                onKeyDown={e => onKeyDown(e, 'v_pulse')}
              />
            </div>
          </div>

          <div>
            <label htmlFor="v_pulse" className="input-label">Pulse (bpm)</label>
            <input 
              id="v_pulse"
              type="number" 
              placeholder="72" 
              className="input-field font-mono"
              value={pulse} onChange={e => setPulse(e.target.value)}
              onKeyDown={e => onKeyDown(e, 'v_temp')}
            />
          </div>

          <div>
            <label htmlFor="v_temp" className="input-label">Temperature (°F)</label>
            <input 
              id="v_temp"
              type="number" 
              placeholder="98.6" 
              className="input-field font-mono"
              value={temp} onChange={e => setTemp(e.target.value)}
              onKeyDown={e => onKeyDown(e, 'v_weight')}
            />
          </div>

          <div>
            <label htmlFor="v_weight" className="input-label">Weight (kg)</label>
            <input 
              id="v_weight"
              type="number" 
              placeholder="70.5" 
              className="input-field font-mono"
              value={weight} onChange={e => setWeight(e.target.value)}
              onKeyDown={e => onKeyDown(e, 'v_notes')}
            />
          </div>
        </div>

        <div className="border-t border-border pt-4">
           <label htmlFor="v_notes" className="input-label">Quick Notes</label>
           <textarea 
             id="v_notes"
             rows={3} 
             className="input-field resize-none text-sm" 
             placeholder="e.g. Patient feels slightly dizzy..."
             value={notes} onChange={e => setNotes(e.target.value)}
             onKeyDown={e => {
                if (e.key === 'Enter' && e.ctrlKey) handleSubmit();
             }}
           />
           <p className="text-[10px] text-text-muted text-right mt-1">Ctrl+Enter to save</p>
        </div>
      </div>
    </Drawer>
  );
}
