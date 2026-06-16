'use client';

import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { AlertCircle, UserCheck, Calendar, ArrowRight, Loader2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { toast } from 'sonner';
import { useReceptionistData } from '@/hooks/useReceptionistData';
import { useClinicStore } from '@/stores/clinicStore';

interface WalkInFlowModalProps {
  open: boolean;
  onClose: () => void;
  initialSearch?: string;
  patientId?: string | null;
  patientName?: string | null;
}

export function WalkInFlowModal({ open, onClose, initialSearch, patientId, patientName }: WalkInFlowModalProps) {
  const queryClient = useQueryClient();
  const { checkInMutation } = useReceptionistData();
  const { activeClinicId } = useClinicStore();

  // Step 1: Patient Details (new or fetched)
  const [firstName, setFirstName] = useState(initialSearch?.split(' ')[0] || '');
  const [lastName, setLastName] = useState(initialSearch?.split(' ').slice(1).join(' ') || '');
  const [phone, setPhone] = useState('');

  // Step 2: Walk-in / Appointment
  const [doctorId, setDoctorId] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');

  // State control
  const [step, setStep] = useState<'DETAILS' | 'DUPLICATE_WARNING' | 'BOOKING' | 'CHECKING_IN'>('DETAILS');
  const [duplicateCandidates, setDuplicateCandidates] = useState<any[]>([]);
  const [overrideReason, setOverrideReason] = useState('');

  // Results
  const [createdAppointmentId, setCreatedAppointmentId] = useState<string | null>(null);
  const [createdPatientId, setCreatedPatientId] = useState<string | null>(null);

  // Load real clinic doctors
  const { data: doctors = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ['appointments', 'doctors', activeClinicId],
    queryFn: () => api.get<{ id: string; name: string }[]>('/appointments/doctors'),
    enabled: open,
  });

  // Reset state when opened/closed
  useEffect(() => {
    if (open) {
      if (patientId) {
        setStep('BOOKING');
      } else {
        setStep('DETAILS');
        setFirstName(initialSearch?.split(' ')[0] || '');
        setLastName(initialSearch?.split(' ').slice(1).join(' ') || '');
        setPhone('');
      }
      setDoctorId('');
      setChiefComplaint('');
      setCreatedAppointmentId(null);
      setCreatedPatientId(null);
    }
  }, [open, patientId, initialSearch]);

  const createPatientMutation = useMutation({
    mutationFn: (payload: any) => api.post<any>('/patients', payload),
    onSuccess: (data: any) => {
      if (data?.code === 'DUPLICATE_WARNING') {
        setDuplicateCandidates(data.candidates ?? []);
        setStep('DUPLICATE_WARNING');
      } else {
        setCreatedPatientId(data.id);
        setStep('BOOKING');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to register patient');
    },
  });

  const overrideDuplicateMutation = useMutation({
    mutationFn: (payload: any) => api.post<any>('/patients', payload),
    onSuccess: (data: any) => {
      setCreatedPatientId(data.id);
      setStep('BOOKING');
    },
    onError: (err: any) => toast.error('Failed to override: ' + (err.response?.data?.message || err.message)),
  });

  const bookAppointmentMutation = useMutation({
    mutationFn: () => {
      const resolvedPatientId = patientId || createdPatientId;
      if (!resolvedPatientId) throw new Error('No patient selected or created.');
      if (!doctorId) throw new Error('Please select a doctor.');
      return api.post<any>('/appointments/walk-in', {
        patientId: resolvedPatientId,
        doctorId,
        chiefComplaint: chiefComplaint || undefined,
      });
    },
    onSuccess: (data: any) => {
      setCreatedAppointmentId(data.id);
      setStep('CHECKING_IN');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      toast.success('Walk-in appointment created — ready for check-in');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Booking failed'),
  });

  const handleNext = () => {
    if (step === 'DETAILS') {
      if (!patientId) {
        const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
        if (!fullName) { toast.error('Patient name is required'); return; }
        if (!phone || phone.length < 7) { toast.error('Valid phone number is required'); return; }
        createPatientMutation.mutate({ firstName, lastName, phone });
      } else {
        setStep('BOOKING');
      }
    } else if (step === 'BOOKING') {
      bookAppointmentMutation.mutate();
    } else if (step === 'CHECKING_IN') {
      if (createdAppointmentId) {
        checkInMutation.mutate(createdAppointmentId, {
          onSuccess: () => {
            toast.success('Patient checked in — queue entry generated');
            queryClient.invalidateQueries({ queryKey: ['queue'] });
            queryClient.invalidateQueries({ queryKey: ['appointments'] });
            queryClient.invalidateQueries({ queryKey: ['patients'] });
            onClose();
          },
        });
      }
    }
  };

  const handleOverride = () => {
    if (!overrideReason || overrideReason.trim().length < 5) {
      toast.error('Must provide a detailed reason for override (min 5 chars)');
      return;
    }
    overrideDuplicateMutation.mutate({
      firstName,
      lastName,
      phone,
      overrideDuplicate: true,
      overrideReason: overrideReason.trim(),
    });
  };

  const stepBusy = createPatientMutation.isPending || bookAppointmentMutation.isPending || overrideDuplicateMutation.isPending;

  return (
    <Modal open={open} onClose={onClose} title={patientId ? `Walk-In: ${patientName || 'Existing Patient'}` : 'New Patient Registration'} size="lg">
      <div className="space-y-6 py-2">
        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {['DETAILS', 'BOOKING', 'CHECKING_IN'].map((s, i) => {
            const labels: Record<string, string> = {
              DETAILS: 'Patient Details',
              BOOKING: 'Assign Doctor',
              CHECKING_IN: 'Check-In',
            };
            const active = step === s || (step === 'DUPLICATE_WARNING' && s === 'DETAILS');
            return (
              <span key={s} className={`flex items-center gap-2`}>
                <span className={`px-3 py-1 text-xs font-semibold rounded-full transition-all ${active ? 'bg-accent text-white shadow-glow-sm' : 'bg-surface-3 text-text-muted'}`}>
                  {i + 1}. {labels[s]}
                </span>
                {i < 2 && <ArrowRight size={12} className="text-border" />}
              </span>
            );
          })}
        </div>

        {/* STEP: DETAILS */}
        {step === 'DETAILS' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="input-label">First Name *</label>
                <input autoFocus className="input-field" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Rahul" />
              </div>
              <div>
                <label className="input-label">Last Name</label>
                <input className="input-field" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Sharma" />
              </div>
              <div className="col-span-2">
                <label className="input-label">Phone Number *</label>
                <input className="input-field" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" type="tel" />
              </div>
            </div>
          </div>
        )}

        {/* STEP: DUPLICATE WARNING */}
        {step === 'DUPLICATE_WARNING' && (
          <div className="p-5 rounded-lg border border-status-danger/30 bg-status-danger-bg space-y-4">
            <div className="flex gap-3 text-status-danger">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-sm">Potential Duplicate Detected</h3>
                <p className="text-xs opacity-80 mt-1">
                  {duplicateCandidates.length} existing patient(s) match this phone or name.
                </p>
              </div>
            </div>

            {/* Show candidates */}
            <div className="space-y-2">
              {duplicateCandidates.map((c) => (
                <div key={c.id} className="bg-surface-1 px-3 py-2 rounded border border-border flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-text-primary">{c.fullName}</span>
                  <span className="text-xs font-mono text-text-muted">{c.phone}</span>
                </div>
              ))}
            </div>

            <div className="bg-surface-1 p-3 rounded border border-border">
              <label className="input-label mb-2 text-status-warning flex items-center gap-2">
                <UserCheck size={14} /> Audit Trail Justification Required
              </label>
              <input
                className="input-field bg-surface-2 border-status-warning/40 focus:border-status-warning"
                placeholder="e.g. Shared family phone number, confirmed different person"
                value={overrideReason}
                onChange={e => setOverrideReason(e.target.value)}
                autoFocus
              />
              <p className="text-[10px] text-text-muted mt-2">This action is permanently logged to your profile.</p>
            </div>

            <div className="flex gap-3 justify-end mt-4">
              <button onClick={() => setStep('DETAILS')} className="btn-secondary text-xs">Back</button>
              <button onClick={handleOverride} disabled={overrideDuplicateMutation.isPending} className="btn-danger text-xs px-4">
                {overrideDuplicateMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Log Override & Proceed'}
              </button>
            </div>
          </div>
        )}

        {/* STEP: BOOKING */}
        {step === 'BOOKING' && (
          <div className="space-y-4">
            {patientId && patientName && (
              <div className="p-3 bg-surface-2 border border-border rounded flex items-center gap-2 mb-2">
                 <UserCheck size={16} className="text-status-success" />
                 <span className="text-sm">Patient selected: <strong>{patientName}</strong></span>
              </div>
            )}
            <div>
              <label className="input-label">Assign Doctor *</label>
              {doctors.length === 0 ? (
                <div className="p-3 bg-status-warning-bg border border-status-warning/30 rounded text-sm text-status-warning">
                  No active doctors found in this clinic. Add doctors via Owner → Staff Management first.
                </div>
              ) : (
                <select className="input-field" value={doctorId} onChange={e => setDoctorId(e.target.value)}>
                  <option value="">-- Select Available Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="input-label">Chief Complaint (optional)</label>
              <input
                className="input-field"
                value={chiefComplaint}
                onChange={e => setChiefComplaint(e.target.value)}
                placeholder="e.g. Fever, headache since 2 days"
              />
            </div>
          </div>
        )}

        {/* STEP: CHECKING_IN */}
        {step === 'CHECKING_IN' && (
          <div className="p-6 text-center space-y-4 border border-border rounded-lg bg-surface-2">
            <Calendar size={32} className="mx-auto text-accent mb-2" />
            <h3 className="heading-2">Walk-In Appointment Created</h3>
            <p className="text-sm border inline-block px-3 py-1 rounded bg-surface-3 border-border font-mono text-text-muted">
              ID: {createdAppointmentId?.slice(0, 8)}...
            </p>
            <p className="body-sm">
              Patient is <strong>SCHEDULED</strong>. Click below when they are physically at the desk to assign a queue token.
            </p>
            <div className="pt-4">
              <button
                onClick={handleNext}
                disabled={checkInMutation.isPending}
                className="btn-primary w-full shadow-glow-sm shadow-accent/20 h-11"
              >
                {checkInMutation.isPending
                  ? <Loader2 className="animate-spin" size={16} />
                  : '✓ EXPLICIT CHECK-IN — GENERATE QUEUE TOKEN'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer actions (not shown on duplicate-warning and checking-in steps) */}
      {step !== 'DUPLICATE_WARNING' && step !== 'CHECKING_IN' && (
        <div className="flex justify-end gap-3 mt-6 border-t border-border pt-4">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button
            onClick={handleNext}
            disabled={stepBusy || (step === 'BOOKING' && !doctorId)}
            className="btn-primary min-w-[120px]"
          >
            {stepBusy ? <Loader2 size={16} className="animate-spin" /> : step === 'BOOKING' ? 'Book Walk-In' : 'Continue'}
          </button>
        </div>
      )}
    </Modal>
  );
}
