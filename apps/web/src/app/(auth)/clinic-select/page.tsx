'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Building2, ChevronRight, Stethoscope, ShieldCheck } from 'lucide-react';
import { useClinicStore } from '@/stores/clinicStore';
import { useAuthStore } from '@/stores/authStore';

const ROLE_ROUTES: Record<string, string> = {
  CLINIC_OWNER: '/owner/dashboard',
  RECEPTIONIST: '/receptionist/dashboard',
  DOCTOR: '/doctor/dashboard',
  PATIENT: '/patient/dashboard',
};

const PLAN_COLORS: Record<string, string> = {
  PILOT: '#6366f1',
  GROWTH: '#10b981',
  ENTERPRISE: '#f59e0b',
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

export default function ClinicSelectPage() {
  const router = useRouter();
  const { clinicMemberships, setActiveClinic } = useClinicStore();
  const { user } = useAuthStore();

  // If store has only 1 membership (e.g. navigated here directly), auto-redirect
  useEffect(() => {
    if (clinicMemberships.length === 1) {
      handleSelect(clinicMemberships[0]);
    } else if (clinicMemberships.length === 0) {
      router.replace('/login');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelect = (membership: typeof clinicMemberships[0]) => {
    setActiveClinic({
      id: membership.clinicId,
      name: membership.clinicName,
      plan: membership.plan as any,
    });
    const destination = ROLE_ROUTES[membership.role] || '/';
    router.push(destination);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6"
      style={{ background: 'linear-gradient(135deg, #08090c 0%, #0e1016 100%)' }}>

      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className="w-full max-w-md space-y-6"
      >
        {/* Header */}
        <motion.div variants={item} className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 mb-4 shadow-glow-sm">
            <Stethoscope size={22} className="text-accent" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">Select Clinic</h1>
          <p className="text-sm text-text-muted mt-1">
            Welcome back, {user?.name?.split(' ')[0]}. Choose which clinic to enter.
          </p>
        </motion.div>

        {/* Clinic Cards */}
        <motion.div variants={item} className="space-y-3">
          {clinicMemberships.map((m) => (
            <button
              key={m.clinicId}
              onClick={() => handleSelect(m)}
              className="w-full group glass-card p-4 flex items-center gap-4 hover:border-accent/40 hover:bg-accent/5 transition-all duration-200 text-left"
            >
              {/* Clinic Avatar */}
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  background: `${PLAN_COLORS[m.plan] || '#6366f1'}15`,
                  borderColor: `${PLAN_COLORS[m.plan] || '#6366f1'}30`,
                }}
              >
                <Building2 size={18} style={{ color: PLAN_COLORS[m.plan] || '#6366f1' }} />
              </div>

              {/* Clinic Info */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-text-primary truncate">{m.clinicName}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {m.role.replace('_', ' ')}
                  </span>
                  <span className="text-border">•</span>
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: PLAN_COLORS[m.plan] || '#6366f1' }}
                  >
                    {m.plan}
                  </span>
                </div>
              </div>

              <ChevronRight size={16} className="text-border group-hover:text-accent transition-colors shrink-0" />
            </button>
          ))}
        </motion.div>

        {/* Trust Footer */}
        <motion.p variants={item} className="text-center text-[11px] text-text-muted flex items-center justify-center gap-1.5">
          <ShieldCheck size={12} className="text-status-success" />
          Clinic context is isolated. No data crosses clinic boundaries.
        </motion.p>
      </motion.div>
    </div>
  );
}
