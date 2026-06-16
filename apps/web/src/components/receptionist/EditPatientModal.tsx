'use client';

import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Loader2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { toast } from 'sonner';

interface EditPatientModalProps {
  open: boolean;
  onClose: () => void;
  patient: any;
}

export function EditPatientModal({ open, onClose, patient }: EditPatientModalProps) {
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open && patient) {
      setFullName(patient.fullName || '');
      setPhone(patient.phone || '');
      setEmail(patient.email || '');
      setDateOfBirth(patient.dateOfBirth ? new Date(patient.dateOfBirth).toISOString().split('T')[0] : '');
      setGender(patient.gender || '');
      setNotes(patient.notes || '');
    }
  }, [open, patient]);

  const updatePatientMutation = useMutation({
    mutationFn: (payload: any) => api.patch(`/patients/${patient.id}`, payload),
    onSuccess: () => {
      toast.success('Patient profile updated successfully');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      onClose();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to update patient');
    },
  });

  const handleSave = () => {
    if (!fullName.trim() || !phone.trim()) {
      toast.error('Name and Phone are required.');
      return;
    }
    updatePatientMutation.mutate({
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      dateOfBirth: dateOfBirth || undefined,
      gender: gender || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Patient Profile" size="md">
      <div className="space-y-4 py-2">
        <div>
          <label className="input-label">Full Name *</label>
          <input
            className="input-field"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="John Doe"
          />
        </div>
        <div>
          <label className="input-label">Phone Number *</label>
          <input
            className="input-field"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            type="tel"
          />
        </div>
        <div>
          <label className="input-label">Email Address</label>
          <input
            className="input-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="john@example.com"
            type="email"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="input-label">Date of Birth</label>
            <input
              className="input-field"
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div>
            <label className="input-label">Gender</label>
            <select
              className="input-field"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="">-- Select --</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
        </div>
        <div>
          <label className="input-label">Notes (Internal)</label>
          <textarea
            className="input-field min-h-[80px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any specific instructions or medical context..."
          />
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-6 border-t border-border pt-4">
        <button onClick={onClose} className="btn-secondary" disabled={updatePatientMutation.isPending}>
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={updatePatientMutation.isPending}
          className="btn-primary min-w-[120px]"
        >
          {updatePatientMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Save Changes'}
        </button>
      </div>
    </Modal>
  );
}
