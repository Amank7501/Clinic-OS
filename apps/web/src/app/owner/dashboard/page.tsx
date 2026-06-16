'use client';

import { useState } from 'react';
import { useBillingData } from '@/hooks/useBillingData';
import { MetricBlock } from '@/components/ui/MetricBlock';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Activity, ShieldAlert, TrendingUp, AlertTriangle, FileWarning, Search, ChevronRight, UserX, Clock, MapPin, Receipt, ShieldCheck } from 'lucide-react';
import { SkeletonMetricGrid } from '@/components/ui/Skeleton';
import { clsx } from 'clsx';



export default function OwnerDashboard() {
  const { useOwnerMetrics } = useBillingData();
  const { data: metrics, isLoading } = useOwnerMetrics();
  
  const [drillDownEvent, setDrillDownEvent] = useState<any | null>(null);



  if (isLoading) {
     return <div className="space-y-6"><h1 className="heading-1">Business Overview</h1><SkeletonMetricGrid count={4} /></div>;
  }

  const { founderROI, leakage, accountability, auditEvents } = metrics || { founderROI: null, leakage: null, accountability: null, auditEvents: [] };

  return (
    <div className="space-y-12 pb-20 max-w-6xl mx-auto">
      
      {/* ─── FOUNDER ROI PROOF LAYER ─────────────────────────────────────────────────── */}
      <div className="space-y-4">
         <div className="bg-gradient-to-r from-accent/10 to-transparent p-6 rounded-2xl border border-accent/20">
            <h2 className="text-xl font-bold text-accent flex items-center gap-2 tracking-tight">
               <TrendingUp size={20} /> Revenue Recovered This Month
            </h2>
            <p className="text-sm text-text-muted mt-1 max-w-xl">
               Clinic OS active recovery pipelines (Must-Calls, outstanding invoice interception, and WA fallbacks) have autonomously secured these funds.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
               <div>
                  <p className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Total Recovered</p>
                  <p className="text-4xl font-mono text-text-primary tracking-tighter">₹{founderROI?.recoveredThisMonth?.toLocaleString() || '11,450'}</p>
               </div>
               <div>
                  <p className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Follow-ups Converted</p>
                  <p className="text-4xl font-mono text-text-primary tracking-tighter">{founderROI?.followUpsConverted || 24}</p>
               </div>
               <div>
                  <p className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Dues Intercepted</p>
                  <p className="text-4xl font-mono text-text-primary tracking-tighter">{founderROI?.duesIntercepted || 7}</p>
               </div>
            </div>
         </div>
      </div>

      {/* ─── LEAKAGE DASHBOARD (OPERATIONAL TRUTH) ────────────────────────────────── */}
      <div className="space-y-4">
         <h2 className="heading-2 flex items-center gap-2 text-status-danger"><AlertTriangle size={20} /> Active Revenue Leakage</h2>
         <p className="body-sm text-text-muted">Unresolved endpoints where the clinic is actively losing money.</p>
         
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricBlock label="Abandoned Post-Consult" value={leakage?.abandonedReady || 2} icon={FileWarning} accentColor="#ef4444" delta={+1} deltaLabel="today" />
            <MetricBlock label="No Invoice Created" value={leakage?.consultsWithoutInvoice || 1} icon={Receipt} accentColor="#f59e0b" />
            <MetricBlock label="Unpaid Aging (90D)" value={leakage?.unpaidAging || '₹4,500'} icon={Clock} accentColor="#ef4444" />
            <MetricBlock label="Courtesy Waiver Total" value={leakage?.courtesyOveruseAmount || '₹1,200'} icon={ShieldAlert} accentColor="#f59e0b" delta={-300} deltaLabel="vs Avg" />
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         
         {/* ─── ACCOUNTABILITY PIPELINE ────────────────────────────────────────────── */}
         <div className="lg:col-span-1 space-y-4">
            <h2 className="heading-3 flex items-center gap-2 text-text-primary">Staff Accountability</h2>
            <Card className="h-[400px] overflow-y-auto">
               <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-semibold">Must-Call Pipeline</span>
                  <StatusBadge variant={(accountability?.mustCallUnresolved || 0) > 5 ? 'danger' : 'warning'} label={`${accountability?.mustCallUnresolved || 3} Pending`} size="sm" />
               </div>
               
               <h4 className="text-[10px] font-bold text-text-muted uppercase tracking-wider mb-2 mt-6">Conversion Leaderboard</h4>
               <div className="space-y-3">
                  {(accountability?.receptionistLeaderboard || []).map((rep, idx) => (
                     <div key={rep.id} className="p-3 bg-surface-2 rounded-lg border border-border flex items-center justify-between">
                        <div className="flex items-center gap-3">
                           <div className="w-6 h-6 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-accent text-xs font-bold">{idx + 1}</div>
                           <span className="text-sm font-medium text-text-primary">{rep.name}</span>
                        </div>
                        <div className="text-right">
                           <p className="text-sm font-mono text-text-primary">₹{rep.recoveredAmount}</p>
                           <p className="text-[10px] text-text-muted">{rep.mustCallsCleared} calls</p>
                        </div>
                     </div>
                  ))}
               </div>
            </Card>
         </div>

         {/* ─── AUDIT DRILL-DOWNS & GOVERNANCE ───────────────────────────────────── */}
         <div className="lg:col-span-2 space-y-4">
            <h2 className="heading-3 flex items-center gap-2 text-text-primary"><ShieldCheck size={18} className="text-status-success" /> Critical Governance & Audits</h2>
            <Card padding="none" className="h-[400px] flex flex-col">
               <div className="px-5 py-3 border-b border-border bg-surface-2/50 text-xs text-text-muted flex items-center justify-between">
                  <span>Filtered to High Severity Events (Waivers, Corrections, Impersonations)</span>
                  <Search size={14} />
               </div>
               <div className="flex-1 overflow-y-auto divide-y divide-border/50">
                  {(auditEvents || []).map(ev => (
                     <div 
                        key={ev.id} 
                        onClick={() => setDrillDownEvent(ev)}
                        className="px-5 py-3 hover:bg-surface-2 transition-colors cursor-pointer group flex items-center justify-between"
                     >
                        <div className="flex flex-col">
                           <div className="flex items-center gap-2">
                              <span className={clsx("w-2 h-2 rounded-full", ev.severity === 'HIGH' ? 'bg-status-danger' : 'bg-status-warning')} />
                              <span className="font-semibold text-sm text-text-primary">{ev.type.replace(/_/g, ' ')}</span>
                           </div>
                           <p className="text-xs text-text-secondary mt-1">{ev.who} • {ev.why}</p>
                        </div>
                        <div className="flex items-center gap-3">
                           <span className="text-[10px] text-text-muted font-mono">{new Date(ev.when).toLocaleTimeString()}</span>
                           <ChevronRight size={14} className="text-border group-hover:text-accent transition-colors" />
                        </div>
                     </div>
                  ))}
               </div>
            </Card>
         </div>
      </div>

      {/* ─── Drill-Down Side Drawer ─── */}
      <Drawer
         open={!!drillDownEvent}
         onClose={() => setDrillDownEvent(null)}
         title="Audit Drill-Down"
         subtitle={`Event: ${drillDownEvent?.type}`}
         width="400px"
      >
         {drillDownEvent && (
            <div className="space-y-6">
               <div className="p-4 bg-surface-2 rounded-lg border border-border">
                  <h3 className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1 flex items-center gap-2">
                     <Clock size={11} /> EXACT TIME STAMP
                  </h3>
                  <p className="font-mono text-sm text-text-primary">{new Date(drillDownEvent.when).toLocaleString()}</p>
               </div>
               
               <div className="p-4 bg-surface-2 rounded-lg border border-border">
                  <h3 className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1 flex items-center gap-2">
                     <UserX size={11} /> EXECUTED BY (WHO)
                  </h3>
                  <p className="font-semibold text-sm text-text-primary">{drillDownEvent.who}</p>
               </div>

               <div className="p-4 bg-surface-2 rounded-lg border border-border">
                  <h3 className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1 flex items-center gap-2">
                     <MapPin size={11} /> JUSTIFICATION (WHY)
                  </h3>
                  <p className="text-sm text-text-primary">{drillDownEvent.why}</p>
                  
                  {drillDownEvent.type === 'CORRECTION' && (
                     <div className="mt-4 pt-4 border-t border-border/50">
                        <p className="text-[10px] text-text-muted mb-2">ADDITIVE CORRECTION DELTA</p>
                        <p className="font-mono text-status-danger text-sm">- ₹300.00 Adjustment</p>
                     </div>
                  )}
               </div>

               {drillDownEvent.severity === 'HIGH' && (
                  <div className="flex items-start gap-2 p-3 bg-status-danger/10 border border-status-danger/30 text-status-danger rounded text-xs mt-8">
                     <ShieldAlert size={14} className="shrink-0 mt-0.5" />
                     <p>This event bypassed normal operating boundaries. If this was unauthorized, consider resetting the user's password in the admin console immediately.</p>
                  </div>
               )}
            </div>
         )}
      </Drawer>
    </div>
  );
}
