'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Stethoscope, Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'founder@clinicos.app', password: 'Pilot123!', color: '#8b5cf6' },
  { label: 'Clinic Owner', email: 'owner@demo.com', password: 'demo123', color: '#3b82f6' },
  { label: 'Receptionist', email: 'reception@demo.com', password: 'demo123', color: '#10b981' },
  { label: 'Doctor', email: 'doctor@demo.com', password: 'demo123', color: '#f59e0b' },
];

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

export default function LoginPage() {
  const { login, isLoggingIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login({ email, password });
  };

  const fillDemo = (account: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(account.email);
    setPassword(account.password);
  };

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">

      {/* Logo + headline */}
      <motion.div variants={item} className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 mb-4 shadow-glow-sm">
          <Stethoscope size={22} className="text-accent" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Clinic OS
        </h1>
        <p className="text-sm text-text-muted mt-1">
          Sign in to your workspace
        </p>
      </motion.div>

      {/* Form card */}
      <motion.div variants={item} className="glass-card p-6 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label htmlFor="email" className="input-label">Email address</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@clinic.com"
              className="input-field"
            />
          </div>

          {/* Password */}
          <div>
            <label htmlFor="password" className="input-label">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoggingIn}
            className="btn-primary w-full mt-2"
          >
            {isLoggingIn ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                Sign in
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>
      </motion.div>

      {/* Demo quick-login */}
      <motion.div variants={item} className="space-y-2">
        <p className="text-center text-xs text-text-muted">
          Quick demo access
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.label}
              onClick={() => fillDemo(acc)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-surface-2 border border-border hover:border-border-strong hover:bg-surface-3 transition-all group text-left"
            >
              <div
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: acc.color, boxShadow: `0 0 6px ${acc.color}60` }}
              />
              <span className="text-xs font-medium text-text-secondary group-hover:text-text-primary transition-colors">
                {acc.label}
              </span>
            </button>
          ))}
        </div>
      </motion.div>

      {/* Footer */}
      <motion.p variants={item} className="text-center text-[11px] text-text-muted">
        Protected by enterprise-grade security
      </motion.p>
    </motion.div>
  );
}
