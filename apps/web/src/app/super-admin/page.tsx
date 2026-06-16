'use client';

import { useState } from 'react';
import { useGovernanceData } from '@/hooks/useGovernanceData';
import { Card } from '@/components/ui/Card';
import { SkeletonTable } from '@/components/ui/Skeleton';
import { Building2, Rocket, Activity, Globe, DollarSign, ShieldAlert, Loader2, X, AlertTriangle, ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/authStore';
import { useClinicStore } from '@/stores/clinicStore';

// Pre-approved impersonation reason categories
const REASON_CATEGORIES = [
  'Critical Bug Investigation',
  'Data Integrity Audit',
  'Customer Support Escalation',
  'Billing Dispute Resolution',
  'Security Incident Response',
  'Onboarding Assistance',
  'Other (specify below)',
] as const;

interface ImpersonateModalProps {
  clinic: { id: string; name: string };
  onClose: () => void;
}

function ImpersonateModal({ clinic, onClose }: ImpersonateModalProps) {
  const { startImpersonation } = useAuthStore();
  const { setActiveClinic } = useClinicStore();
  const [category, setCategory] = useState<string>('');
  const [detail, setDetail] = useState('');

  const fullReason = detail.trim()
    ? `[${category}] ${detail.trim()}`
    : category;

  const isValid = category.length > 0 && detail.trim().length >= 5;

  const impersonateMutation = useMutation({
    mutationFn: () =>
      api.post<{ accessToken?: string; redirectUrl?: string }>(
        `/super-admin/impersonate`,
        { clinicId: clinic.id, reason: fullReason }
      ),
    onSuccess: (data) => {
      // Activate clinic context for the session
      setActiveClinic({ id: clinic.id, name: clinic.name, plan: 'PILOT' });
      startImpersonation(data?.accessToken || '', {
        id: 'impersonated',
        email: '',
        name: clinic.name,
        role: 'CLINIC_OWNER',
      } as any, fullReason);
      toast.success(`Impersonation started: ${clinic.name}`, { duration: 5000 });
      onClose();
      if (data?.redirectUrl) window.location.href = data.redirectUrl;
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Impersonation blocked by backend'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-md glass-card border-status-danger/40 bg-surface-1 space-y-5 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-status-danger/20 border border-status-danger/30 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} className="text-status-danger" />
            </div>
            <div>
              <h2 className="text-base font-bold text-text-primary">Secure Impersonation</h2>
              <p className="text-xs text-text-muted mt-0.5 font-mono">{clinic.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Warning Banner */}
        <div className="p-3 bg-status-danger/10 border border-status-danger/30 rounded-lg flex items-start gap-2 text-xs text-status-danger">
          <ShieldAlert size={14} className="shrink-0 mt-0.5" />
          <p>This action is fully audited. A reason is <strong>mandatory</strong> and will be logged with your identity, timestamp, and the clinic accessed.</p>
        </div>

        {/* Reason Category */}
        <div>
          <label className="input-label">Reason Category <span className="text-status-danger">*</span></label>
          <div className="relative">
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="input-field appearance-none pr-8"
            >
              <option value="">Select a category...</option>
              {REASON_CATEGORIES.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          </div>
        </div>

        {/* Freeform Detail */}
        <div>
          <label className="input-label">
            Detail Description <span className="text-status-danger">*</span>
            <span className="text-text-muted font-normal ml-1">(min 5 chars)</span>
          </label>
          <textarea
            value={detail}
            onChange={e => setDetail(e.target.value)}
            placeholder="e.g. Patient Mr. Sharma reported duplicate invoice — investigating billing service bug..."
            rows={3}
            className="input-field resize-none"
          />
          <p className="text-[10px] text-text-muted mt-1">{detail.trim().length} characters</p>
        </div>

        {/* TTL Note */}
        <p className="text-[11px] text-text-muted flex items-center gap-1.5">
          <AlertTriangle size={11} className="text-status-warning" />
          Session expires in 30 minutes. You will be automatically returned to Platform Console.
        </p>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="btn-secondary flex-1">Cancel</button>
          <button
            onClick={() => impersonateMutation.mutate()}
            disabled={!isValid || impersonateMutation.isPending}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold bg-status-danger text-white hover:bg-status-danger/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {impersonateMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
            Enter Clinic
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SuperAdminDashboard() {
  const { useExpansionMatrix } = useGovernanceData();
  const { data: clinics, isLoading } = useExpansionMatrix();
  const [impersonateTarget, setImpersonateTarget] = useState<{ id: string; name: string } | null>(null);

  const activeCount = clinics?.filter(c => c.billingStatus === 'ACTIVE').length || 0;
  const totalRecovered = clinics?.reduce((sum, c) => sum + c.recoveredRevenue, 0) || 0;
  const churnRiskCount = clinics?.filter(c => c.renewalRisk === 'HIGH').length || 0;

  return (
    <div className="space-y-10 pb-20 max-w-7xl mx-auto">

      {/* ─── Header ────────────────────────────────────────────── */}
      <div>
        <h1 className="heading-1 flex items-center gap-3"><Globe size={28} className="text-accent" /> Founder Expansion Console</h1>
        <p className="body-sm text-text-muted mt-1 max-w-xl">Bird's-eye platform control. Track fleet growth, monitor onboarding pipelines, and defend high-risk renewals.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card p-6 bg-gradient-to-br from-surface-1 to-surface-2 border-l-4 border-status-success">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1 flex items-center gap-2"><Building2 size={12}/> Paying Fleet</h3>
          <p className="text-3xl font-bold font-mono text-text-primary">{activeCount} Clinics</p>
        </div>
        <div className="glass-card p-6 bg-gradient-to-br from-surface-1 to-surface-2 border-l-4 border-accent">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1 flex items-center gap-2"><DollarSign size={12}/> Platform Value Delivered</h3>
          <p className="text-3xl font-bold font-mono text-text-primary">₹{totalRecovered.toLocaleString()}</p>
        </div>
        <div className="glass-card p-6 bg-gradient-to-br from-status-danger/5 to-surface-2 border-l-4 border-status-danger">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1 flex items-center gap-2"><ShieldAlert size={12}/> High Renewal Risk</h3>
          <p className="text-3xl font-bold font-mono text-status-danger">{churnRiskCount} Clinics</p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="heading-2">Fleet Onboarding & Operations</h2>
        <Card padding="none" className="overflow-hidden bg-surface-1 shadow-glass">
          <div className="grid grid-cols-12 gap-px bg-surface-2 border-b border-border text-[10px] uppercase font-bold tracking-wider text-text-muted">
            <div className="col-span-3 p-4">Clinic Tenant</div>
            <div className="col-span-3 p-4">Onboarding Pipeline</div>
            <div className="col-span-2 p-4 text-center">Value Recovered</div>
            <div className="col-span-2 p-4 text-center">Renewal Risk</div>
            <div className="col-span-2 p-4 text-center">Platform Control</div>
          </div>

          <div className="divide-y divide-border/50">
            {isLoading ? <SkeletonTable rows={5} cols={1} /> : clinics?.map(clinic => (
              <div key={clinic.id} className="grid grid-cols-12 gap-px items-center hover:bg-surface-2 transition-colors group">
                <div className="col-span-3 p-4 flex flex-col">
                  <span className="font-semibold text-sm text-text-primary">{clinic.name}</span>
                  <span className="text-[10px] font-mono text-text-muted mt-1 uppercase">ID: {clinic.id}</span>
                </div>

                <div className="col-span-3 p-4">
                  <div className="flex items-center gap-2">
                    <div className={clsx("h-1.5 w-6 rounded-full", clinic.onboardingState === 'OFFLINE_BINDER' || clinic.onboardingState === 'PILOT_READY' || clinic.onboardingState === 'LIVE' ? "bg-accent" : "bg-surface-3")} />
                    <div className={clsx("h-1.5 w-6 rounded-full", clinic.onboardingState === 'PILOT_READY' || clinic.onboardingState === 'LIVE' ? "bg-accent" : "bg-surface-3")} />
                    <div className={clsx("h-1.5 w-6 rounded-full", clinic.onboardingState === 'LIVE' ? "bg-accent shadow-glow-sm shadow-accent/50" : "bg-surface-3")} />
                  </div>
                  <p className="text-[10px] font-bold text-text-secondary uppercase tracking-wider mt-2">
                    {clinic.onboardingState.replace('_', ' ')}
                  </p>
                </div>

                <div className="col-span-2 p-4 text-center">
                  <span className="font-mono text-sm font-semibold text-text-primary">₹{clinic.recoveredRevenue.toLocaleString()}</span>
                </div>

                <div className="col-span-2 p-4 flex justify-center">
                  <StatusBadge
                    variant={clinic.renewalRisk === 'HIGH' ? 'danger' : clinic.renewalRisk === 'MEDIUM' ? 'warning' : 'success'}
                    label={clinic.renewalRisk}
                    size="sm"
                  />
                </div>

                {/* Impersonation Tunnel — now requires reason modal */}
                <div className="col-span-2 p-4 flex justify-center">
                  <button
                    className="flex items-center justify-center w-10 h-10 rounded-full border border-status-danger/30 text-status-danger bg-status-danger-bg hover:bg-status-danger hover:text-white transition-all shadow-glow-sm shadow-status-danger/10 group-hover:border-status-danger"
                    title="Initiate Secure Impersonation"
                    onClick={() => setImpersonateTarget({ id: clinic.id, name: clinic.name })}
                  >
                    <Activity size={16} />
                  </button>
                </div>
              </div>
            ))}
            {clinics?.length === 0 && (
              <div className="p-12 text-center">
                <Rocket size={32} className="mx-auto text-text-muted mb-3 opacity-50" />
                <p className="text-text-primary font-medium">Ready to scale.</p>
                <p className="text-sm text-text-muted mt-1">No clinics connected to this shard yet.</p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Impersonation Reason Modal */}
      {impersonateTarget && (
        <ImpersonateModal
          clinic={impersonateTarget}
          onClose={() => setImpersonateTarget(null)}
        />
      )}
    </div>
  );
}
