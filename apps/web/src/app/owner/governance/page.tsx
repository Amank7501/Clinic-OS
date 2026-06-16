'use client';

import { useState } from 'react';
import { useGovernanceData, UserRole } from '@/hooks/useGovernanceData';
import { Card } from '@/components/ui/Card';
import { ShieldCheck, UserPlus, Clock, XOctagon, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { Modal } from '@/components/ui/Modal';
import { SkeletonTable } from '@/components/ui/Skeleton';

export default function OwnerGovernanceConsole() {
  const { useStaffMatrix, useSecurityAudits, inviteMemberMutation, activateMemberMutation, revokeMemberMutation } = useGovernanceData();
  const { data: staff, isLoading: staffLoading } = useStaffMatrix();
  const { data: audits, isLoading: auditsLoading } = useSecurityAudits();

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('RECEPTIONIST');
  const [auditTab, setAuditTab] = useState<'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');

  const filteredAudits = audits?.filter(a => a.severity === auditTab) || [];

  const handleInvite = () => {
     inviteMemberMutation.mutate({ email: inviteEmail, role: inviteRole }, {
        onSuccess: () => setInviteModalOpen(false)
     });
  };

  return (
    <div className="space-y-10 pb-20 max-w-6xl mx-auto">
      
      {/* ─── Header ───────────────────────────────────────────── */}
      <div>
         <h1 className="heading-1 flex items-center gap-3"><ShieldCheck size={28} className="text-status-success" /> Platform Governance</h1>
         <p className="body-sm text-text-muted mt-1 max-w-xl">Strictly control who can access your clinic's data and audit critical system modifications.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         
         {/* ─── STAFF MATRIX ──────────────────────────────────────── */}
         <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
               <h2 className="heading-2">Staff Matrix</h2>
               <button onClick={() => setInviteModalOpen(true)} className="btn-primary flex items-center gap-2 h-9 px-4 text-xs font-bold shadow-glow-sm shadow-accent/20">
                  <UserPlus size={14} /> Dispatch Invite
               </button>
            </div>

            <Card padding="none" className="overflow-hidden">
               <div className="grid grid-cols-12 gap-px bg-surface-2 border-b border-border text-[10px] uppercase font-bold tracking-wider text-text-muted">
                  <div className="col-span-4 p-3">Member</div>
                  <div className="col-span-3 p-3">Role</div>
                  <div className="col-span-3 p-3">Lifecycle State</div>
                  <div className="col-span-2 p-3 text-center">Action</div>
               </div>
               
               <div className="divide-y divide-border">
                  {staffLoading ? <SkeletonTable rows={3} cols={1} /> : staff?.map(member => (
                     <div key={member.id} className="grid grid-cols-12 gap-px items-center hover:bg-surface-2 transition-colors">
                        <div className="col-span-4 p-4">
                           <p className="text-sm font-semibold text-text-primary">{member.name}</p>
                           <p className="text-xs text-text-muted">{member.email}</p>
                        </div>
                        <div className="col-span-3 p-4">
                           <span className="text-xs font-mono font-medium text-text-secondary">{member.role}</span>
                        </div>
                        <div className="col-span-3 p-4">
                           {/* Strict Lifecycle Visibility */}
                           <div className={clsx("inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] font-bold tracking-wider uppercase",
                              member.status === 'ACTIVE' ? "bg-status-success/10 border-status-success/30 text-status-success" :
                              member.status === 'ACCEPTED' ? "bg-status-warning/10 border-status-warning/30 text-status-warning" :
                              member.status === 'INVITED' ? "bg-status-info/10 border-status-info/30 text-status-info" :
                              "bg-status-danger/10 border-status-danger/30 text-status-danger"
                           )}>
                              {member.status === 'ACCEPTED' && <AlertTriangle size={12} />}
                              {member.status === 'ACTIVE' && <CheckCircle2 size={12} />}
                              {member.status === 'INVITED' && <Clock size={12} />}
                              {(member.status === 'EXPIRED' || member.status === 'REVOKED') && <XOctagon size={12} />}
                              {member.status === 'ACCEPTED' ? 'Pending Activation' : member.status}
                           </div>
                        </div>
                        <div className="col-span-2 p-4 flex items-center justify-center gap-2">
                           {/* Explicit Action Boundary */}
                           {member.status === 'ACCEPTED' && (
                              <button 
                                onClick={() => activateMemberMutation.mutate(member.id)}
                                className="btn-primary bg-status-success hover:bg-status-success/80 text-[10px] h-7 px-3 whitespace-nowrap shadow-glow-sm shadow-status-success/20"
                              >
                                 Grant Access
                              </button>
                           )}
                           {member.status === 'ACTIVE' && (
                              <button 
                                onClick={() => revokeMemberMutation.mutate(member.id)}
                                className="text-xs font-semibold text-text-muted hover:text-status-danger transition-colors underline"
                              >
                                 Revoke
                              </button>
                           )}
                        </div>
                     </div>
                  ))}
               </div>
            </Card>
            
            <div className="flex items-start gap-2 p-3 bg-status-info-bg border border-status-info/30 text-status-info rounded-lg text-xs">
               <AlertTriangle size={14} className="shrink-0 mt-0.5" />
               <p><strong>Security Rule:</strong> Even if a staff member accepts an invite, their access remains fully blocked until you click <strong className="font-mono bg-status-info/20 px-1 py-0.5 rounded">Grant Access</strong>. There is no silent auto-activation in Clinic OS.</p>
            </div>
         </div>

         {/* ─── SECURITY TRUST PANEL ───────────────────────────────────── */}
         <div className="lg:col-span-1 space-y-4">
            <h2 className="heading-2">Operational Radar</h2>
            <Card padding="none" className="overflow-hidden">
               
               {/* Severity Tabs */}
               <div className="flex border-b border-border bg-surface-2 p-1">
                  {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((t: any) => (
                     <button 
                       key={t} onClick={() => setAuditTab(t)}
                       className={clsx("flex-1 py-2 text-[10px] uppercase font-bold tracking-wider rounded transition-colors", 
                         auditTab === t ? (t === 'CRITICAL' || t === 'HIGH' ? "bg-status-danger text-white shadow-glow-sm" : "bg-accent text-white") : "text-text-muted hover:bg-surface-3"
                       )}
                     >
                        {t}
                     </button>
                  ))}
               </div>

               <div className="h-[400px] overflow-y-auto divide-y divide-border/50">
                  {auditsLoading ? <SkeletonTable rows={4} cols={1} /> : filteredAudits.map(audit => (
                     <div key={audit.id} className="p-4 hover:bg-surface-2 transition-colors border-l-2" style={{
                        borderLeftColor: audit.severity === 'CRITICAL' ? '#ef4444' : audit.severity === 'HIGH' ? '#f59e0b' : 'transparent'
                     }}>
                        <div className="flex items-start justify-between gap-2 mb-1">
                           <span className="text-xs font-bold text-text-primary leading-tight">{audit.event}</span>
                           <span className="text-[10px] text-text-muted font-mono whitespace-nowrap">{new Date(audit.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-[10px] uppercase tracking-wider text-text-secondary mt-2 flex items-center gap-1">
                           Performed by: <strong className="text-text-primary">{audit.actor}</strong>
                        </p>
                     </div>
                  ))}
                  {filteredAudits.length === 0 && (
                     <div className="p-8 text-center text-xs text-text-muted opacity-60">
                        No {auditTab} severity events logged in the selected window.
                     </div>
                  )}
               </div>
            </Card>
         </div>

      </div>

      <Modal open={inviteModalOpen} onClose={() => setInviteModalOpen(false)} title="Dispatch Trust Invite" size="sm">
         <div className="space-y-4 pt-2">
            <div>
               <label className="input-label">Email Address</label>
               <input type="email" autoFocus className="input-field" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="dr.smith@clinic.com" />
            </div>
            <div>
               <label className="input-label">Authorization Role</label>
               <select className="input-field" value={inviteRole} onChange={e => setInviteRole(e.target.value as any)}>
                  <option value="DOCTOR">Doctor (Clinical Access)</option>
                  <option value="RECEPTIONIST">Receptionist (Billing/Queue Access)</option>
               </select>
            </div>
            <div className="pt-4 flex justify-end">
               <button onClick={handleInvite} disabled={!inviteEmail || inviteMemberMutation.isPending} className="btn-primary w-full">
                  {inviteMemberMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Send Secure Invite Link'}
               </button>
            </div>
         </div>
      </Modal>

    </div>
  );
}
