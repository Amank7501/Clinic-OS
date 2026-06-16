'use client';

import { useAuthStore } from '@/stores/authStore';
import { ShieldAlert, LogOut, Loader2, Hourglass } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useClinicStore } from '@/stores/clinicStore';
import { toast } from 'sonner';

export function ImpersonationBanner() {
  const { isImpersonating, clearImpersonation, impersonationReason, impersonationStartTime } = useAuthStore();
  const { clearState } = useClinicStore();
  const router = useRouter();
  const [isExiting, setIsExiting] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  // 30 Min limit
  const TTL_MS = 30 * 60 * 1000;

  useEffect(() => {
     if (!isImpersonating || !impersonationStartTime) return;

     const interval = setInterval(() => {
        const elapsed = Date.now() - impersonationStartTime;
        const remaining = TTL_MS - elapsed;
        
        if (remaining <= 0) {
           handleForceExit('TTL_EXPIRY');
           clearInterval(interval);
        } else {
           setTimeLeft(remaining);
        }
     }, 1000);

     return () => clearInterval(interval);
  }, [isImpersonating, impersonationStartTime]);

  const handleForceExit = async (reason: 'MANUAL' | 'TTL_EXPIRY') => {
    setIsExiting(true);
    // Simulate cleanup
    await new Promise(resolve => setTimeout(resolve, 500));
    
    clearImpersonation();
    clearState();
    
    if (reason === 'TTL_EXPIRY') {
       toast.error('Impersonation session expired. You have been safely returned to Platform Control.', { duration: 6000 });
    } else {
       toast.success('Clean exit completed. Returned to Platform Control.');
    }

    router.push('/super-admin');
    setIsExiting(false);
  };

  if (!isImpersonating) return null;

  const m = timeLeft ? Math.floor(timeLeft / 60000) : 0;
  const s = timeLeft ? Math.floor((timeLeft % 60000) / 1000) : 0;

  return (
    <div className="sticky top-0 z-[100] w-full bg-status-danger text-white px-4 py-2 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-[0_4px_30px_rgba(239,68,68,0.5)] border-b-2 border-red-900 animate-in slide-in-from-top-full">
      <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
         <div className="flex items-center gap-2 font-bold uppercase tracking-widest text-sm bg-red-950/50 px-3 py-1 rounded">
            <ShieldAlert size={16} className="animate-pulse" />
            DANGER: Impersonation Active
         </div>
         <span className="text-xs font-medium bg-white/20 px-2 py-0.5 rounded">
            Authorized Reason: {impersonationReason || 'Emergency Debug'}
         </span>
      </div>

      <div className="flex items-center gap-4">
         <div className="flex items-center gap-1.5 font-mono text-sm font-bold opacity-90">
            <Hourglass size={14} className={m < 5 ? "animate-spin" : ""} />
            {m.toString().padStart(2, '0')}:{s.toString().padStart(2, '0')} TTL
         </div>

         <button 
           onClick={() => handleForceExit('MANUAL')}
           disabled={isExiting}
           className="flex items-center gap-2 bg-white text-status-danger hover:bg-red-50 hover:text-red-700 px-4 py-1.5 rounded text-xs font-bold transition-colors disabled:opacity-50"
         >
           {isExiting ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
           {isExiting ? 'DESTROYING CONTEXT...' : 'FORCE EXIT'}
         </button>
      </div>
    </div>
  );
}
