'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle, AlertCircle, Loader2, Stethoscope } from 'lucide-react';
import { api } from '@/lib/apiClient';
import { toast } from 'sonner';

interface InviteDetails {
  email: string;
  role: string;
  clinicName: string;
  inviterName: string;
}

export default function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  const { data: invite, isLoading, isError } = useQuery({
    queryKey: ['invite', token],
    queryFn: () => api.get<InviteDetails>(`/governance/members/invite/${token}`),
    enabled: !!token,
    retry: false,
  });

  const acceptMutation = useMutation({
    mutationFn: (payload: { name: string; password: string }) =>
      api.post(`/governance/members/invite/${token}/accept`, payload),
    onSuccess: () => {
      toast.success('Account created! Please sign in.');
      router.push('/login');
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message ?? 'Invite acceptance failed'),
  });

  if (isLoading) {
    return (
      <div className="glass-card p-8 text-center">
        <Loader2 size={24} className="animate-spin text-accent mx-auto mb-3" />
        <p className="text-sm text-text-muted">Verifying invite…</p>
      </div>
    );
  }

  if (isError || !invite) {
    return (
      <div className="glass-card p-8 text-center">
        <AlertCircle size={32} className="text-status-danger mx-auto mb-3" />
        <h2 className="heading-2 mb-1">Invalid Invite</h2>
        <p className="body-sm">This invite link has expired or is no longer valid.</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 mb-4">
          <Stethoscope size={22} className="text-accent" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary">You&apos;re invited</h1>
        <p className="text-sm text-text-muted mt-1">
          {invite.inviterName} invited you to join{' '}
          <span className="text-text-primary font-medium">{invite.clinicName}</span>
        </p>
      </div>

      {/* Role badge */}
      <div className="flex justify-center">
        <span className="badge-info">{invite.role}</span>
      </div>

      {/* Form */}
      <div className="glass-card p-6 space-y-4">
        <div>
          <label className="input-label">Email address</label>
          <input type="email" value={invite.email} disabled className="input-field opacity-50 cursor-not-allowed" />
        </div>
        <div>
          <label className="input-label">Your full name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dr. Jane Smith"
            className="input-field"
          />
        </div>
        <div>
          <label className="input-label">Choose a password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
            className="input-field"
          />
        </div>
        <button
          onClick={() => acceptMutation.mutate({ name, password })}
          disabled={acceptMutation.isPending || !name || password.length < 8}
          className="btn-primary w-full mt-1"
        >
          {acceptMutation.isPending ? (
            <><Loader2 size={15} className="animate-spin" /> Activating…</>
          ) : (
            <><CheckCircle size={15} /> Activate Account</>
          )}
        </button>
      </div>
    </motion.div>
  );
}
