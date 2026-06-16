'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SkeletonTable } from '@/components/ui/Skeleton';
import {
  ArrowLeft, User, Stethoscope, FileText, Phone,
  Activity, Receipt, CalendarCheck, AlertTriangle, ChevronRight,
  Clock, HeartPulse, Thermometer, Weight, Droplets
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { clsx } from 'clsx';

// ─── Types ────────────────────────────────────────────────────────────────────
interface PatientHistoryResponse {
  patient: {
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    dateOfBirth: string | null;
    followUps: { id: string; status: string; scheduledFor: string | null; notes: string | null }[];
    vitalRecords: {
      id: string; recordedAt: string; bpSystolic: number | null; bpDiastolic: number | null;
      heartRate: number | null; temperature: number | null; weight: number | null; notes: string | null;
    }[];
    appointments: {
      id: string; scheduledAt: string; status: string; type: string; doctorName: string;
      chiefComplaint: string | null;
      consultation: { id: string; status: string; diagnosis: string | null; symptoms: string | null } | null;
      invoices: { id: string; status: string; totalAmount: number; invoiceNumber: string }[];
    }[];
    invoices: {
      id: string; invoiceNumber: string; status: string; totalAmount: number; outstandingAmount: number;
      createdAt: string;
    }[];
  };
  summary: {
    unpaidDues: number; totalPaid: number; totalVisits: number;
    lastVisit: string | null; activeFollowUps: number; missedFollowUps: number;
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
function ageYears(dob: string) {
  return Math.floor((Date.now() - new Date(dob).getTime()) / (1000 * 3600 * 24 * 365.25));
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function StatCard({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: boolean }) {
  return (
    <div className={clsx('p-4 rounded-xl border', accent ? 'bg-accent/5 border-accent/20' : 'bg-surface-2 border-border')}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1">{label}</div>
      <div className={clsx('text-xl font-bold', accent ? 'text-accent' : 'text-text-primary')}>{value}</div>
      {sub && <div className="text-[11px] text-text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PatientHistoryPage({ params }: { params: { patientId: string } }) {
  const { patientId } = params;
  const { activeClinicId } = useClinicStore();
  const router = useRouter();
  const [expandedApptId, setExpandedApptId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'visits' | 'vitals' | 'invoices' | 'followups'>('visits');

  const { data, isLoading } = useQuery<PatientHistoryResponse>({
    queryKey: ['patient', 'history', patientId, activeClinicId],
    queryFn: () => api.get(`/patients/${patientId}/history`),
    enabled: !!patientId && !!activeClinicId,
  });

  const patient = data?.patient;
  const summary = data?.summary;

  return (
    <div className="space-y-6 max-w-4xl pb-20">
      {/* Back */}
      <button
        onClick={() => router.push('/doctor/patients')}
        className="flex items-center gap-2 text-sm font-semibold text-text-muted hover:text-text-primary transition-colors"
      >
        <ArrowLeft size={16} /> Back to Patients
      </button>

      {/* Patient Identity Card */}
      <div className="glass-card p-5 flex items-center gap-5">
        <div className="w-14 h-14 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
          <User size={24} className="text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          {isLoading ? (
            <div className="space-y-2">
              <div className="h-6 w-48 bg-surface-3 rounded animate-pulse" />
              <div className="h-4 w-32 bg-surface-3 rounded animate-pulse" />
            </div>
          ) : patient ? (
            <>
              <h1 className="text-xl font-bold text-text-primary">{patient.fullName}</h1>
              <div className="flex flex-wrap items-center gap-4 text-sm text-text-muted mt-1">
                {patient.phone && <span className="flex items-center gap-1.5"><Phone size={12} />{patient.phone}</span>}
                {patient.dateOfBirth && <span>{ageYears(patient.dateOfBirth)} years old</span>}
                {patient.email && <span>{patient.email}</span>}
              </div>
            </>
          ) : null}
        </div>
        {/* Read-only badge */}
        <div className="shrink-0 px-3 py-1.5 rounded-full bg-surface-2 border border-border text-[11px] font-semibold text-text-muted flex items-center gap-1.5">
          <FileText size={11} /> Read-only
        </div>
      </div>

      {/* Summary Stats */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Total Visits" value={summary.totalVisits} sub={summary.lastVisit ? `Last: ${fmtDate(summary.lastVisit)}` : 'No visits yet'} />
          <StatCard label="Follow-Ups" value={summary.activeFollowUps} sub={summary.missedFollowUps > 0 ? `${summary.missedFollowUps} missed` : 'None missed'} accent={summary.activeFollowUps > 0} />
          <StatCard label="Unpaid Dues" value={`Rs.${summary.unpaidDues.toFixed(0)}`} sub="Outstanding balance" accent={summary.unpaidDues > 0} />
          <StatCard label="Total Paid" value={`Rs.${summary.totalPaid.toFixed(0)}`} sub="Lifetime payments" />
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {([
          { key: 'visits', label: 'Visit History', icon: <Stethoscope size={14} /> },
          { key: 'vitals', label: 'Vitals', icon: <HeartPulse size={14} /> },
          { key: 'invoices', label: 'Billing', icon: <Receipt size={14} /> },
          { key: 'followups', label: 'Follow-Ups', icon: <CalendarCheck size={14} /> },
        ] as const).map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={clsx(
              'flex items-center gap-2 px-4 py-3 text-sm font-semibold rounded-t-lg transition-all border-b-2',
              activeTab === tab.key
                ? 'bg-surface-2 text-text-primary border-accent'
                : 'text-text-muted hover:text-text-primary border-transparent hover:bg-surface-2/50'
            )}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {isLoading ? (
        <Card padding="md"><SkeletonTable rows={4} cols={3} /></Card>
      ) : !patient ? null : (

        <>
          {/* ─── Visits Tab ─── */}
          {activeTab === 'visits' && (
            <div className="space-y-3">
              {patient.appointments.length === 0 ? (
                <EmptyState message="No visits on record." />
              ) : patient.appointments.map((appt, idx) => {
                const isExpanded = expandedApptId === appt.id;
                return (
                  <div key={appt.id} className="relative">
                    {idx < patient.appointments.length - 1 && (
                      <div className="absolute left-[19px] top-[52px] w-px bg-border h-full z-0" />
                    )}
                    <button
                      id={`appt-row-${appt.id}`}
                      onClick={() => setExpandedApptId(isExpanded ? null : appt.id)}
                      className="w-full text-left relative z-10"
                    >
                      <Card padding="sm" className={clsx(
                        'flex items-center gap-4 transition-all border-l-4',
                        isExpanded ? 'border-l-accent bg-accent/2' : 'border-l-transparent hover:border-l-accent/50'
                      )}>
                        {/* Date indicator */}
                        <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border flex flex-col items-center justify-center shrink-0 text-center">
                          <div className="text-[11px] font-bold text-text-primary leading-none">{new Date(appt.scheduledAt).getDate()}</div>
                          <div className="text-[9px] text-text-muted uppercase">{new Date(appt.scheduledAt).toLocaleString('en-IN', { month: 'short' })}</div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-text-primary">
                              {appt.consultation?.diagnosis || appt.chiefComplaint || 'No diagnosis'}
                            </span>
                            <StatusBadge
                              variant={appt.status === 'COMPLETED' ? 'success' : appt.status === 'CANCELLED' ? 'danger' : 'warning'}
                              label={appt.status}
                              size="sm"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-text-muted">
                            <span className="flex items-center gap-1"><Clock size={10} />{fmtTime(appt.scheduledAt)}</span>
                            <span>{appt.doctorName}</span>
                            {appt.invoices[0] && (
                              <StatusBadge
                                variant={appt.invoices[0].status === 'PAID' ? 'success' : 'warning'}
                                label={appt.invoices[0].status === 'PAID' ? 'Billed' : 'Pending Bill'}
                                size="sm"
                              />
                            )}
                          </div>
                        </div>

                        <ChevronRight size={16} className={clsx('text-text-muted transition-transform shrink-0', isExpanded && 'rotate-90')} />
                      </Card>
                    </button>

                    {/* Expanded detail */}
                    {isExpanded && appt.consultation && (
                      <div className="mt-2 ml-6 p-4 bg-surface-2 border border-border rounded-xl space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
                        {appt.consultation.symptoms && (
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1">Symptoms</div>
                            <div className="text-sm text-text-secondary">{appt.consultation.symptoms}</div>
                          </div>
                        )}
                        {appt.consultation.diagnosis && (
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1">Diagnosis</div>
                            <div className="text-sm font-semibold text-text-primary p-2 bg-accent/5 border border-accent/20 rounded-lg">{appt.consultation.diagnosis}</div>
                          </div>
                        )}
                        {appt.invoices[0] && (
                          <div className="flex items-center justify-between text-xs text-text-muted pt-2 border-t border-border">
                            <span>Invoice {appt.invoices[0].invoiceNumber}</span>
                            <StatusBadge variant={appt.invoices[0].status === 'PAID' ? 'success' : 'warning'} label={appt.invoices[0].status} size="sm" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ─── Vitals Tab ─── */}
          {activeTab === 'vitals' && (
            <div className="space-y-3">
              {patient.vitalRecords.length === 0 ? (
                <EmptyState message="No vitals recorded for this patient." />
              ) : patient.vitalRecords.map(v => (
                <Card key={v.id} padding="sm" className="flex items-center gap-5">
                  <div className="text-xs font-medium text-text-muted shrink-0 w-24">{fmtDate(v.recordedAt)}</div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 flex-1">
                    {v.bpSystolic && v.bpDiastolic && (
                      <VitalCell icon={<Droplets size={12}/>} label="BP" value={`${v.bpSystolic}/${v.bpDiastolic}`} unit="mmHg" />
                    )}
                    {v.heartRate && <VitalCell icon={<HeartPulse size={12}/>} label="Pulse" value={v.heartRate} unit="bpm" />}
                    {v.temperature && <VitalCell icon={<Thermometer size={12}/>} label="Temp" value={v.temperature} unit="°C" />}
                    {v.weight && <VitalCell icon={<Weight size={12}/>} label="Weight" value={v.weight} unit="kg" />}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* ─── Billing Tab ─── */}
          {activeTab === 'invoices' && (
            <div className="space-y-3">
              {patient.invoices.length === 0 ? (
                <EmptyState message="No invoices found for this patient." />
              ) : patient.invoices.map(inv => (
                <Card key={inv.id} padding="sm" className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-sm text-text-primary">{inv.invoiceNumber}</div>
                    <div className="text-xs text-text-muted mt-0.5">{fmtDate(inv.createdAt)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-sm font-mono font-bold text-text-primary">Rs.{inv.totalAmount.toFixed(2)}</div>
                      {inv.outstandingAmount > 0 && (
                        <div className="text-[11px] text-status-warning">Rs.{inv.outstandingAmount.toFixed(2)} due</div>
                      )}
                    </div>
                    <StatusBadge
                      variant={inv.status === 'PAID' ? 'success' : inv.status === 'PARTIALLY_PAID' ? 'warning' : 'danger'}
                      label={inv.status}
                      size="sm"
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* ─── Follow-Ups Tab ─── */}
          {activeTab === 'followups' && (
            <div className="space-y-3">
              {patient.followUps.length === 0 ? (
                <EmptyState message="No follow-ups on record." />
              ) : patient.followUps.map(fu => (
                <Card key={fu.id} padding="sm" className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {fu.status === 'MISSED' ? (
                      <AlertTriangle size={16} className="text-status-danger shrink-0" />
                    ) : (
                      <CalendarCheck size={16} className="text-status-warning shrink-0" />
                    )}
                    <div>
                      {fu.scheduledFor && <div className="text-sm font-medium text-text-primary">{fmtDate(fu.scheduledFor)}</div>}
                      {fu.notes && <div className="text-xs text-text-muted mt-0.5">{fu.notes}</div>}
                    </div>
                  </div>
                  <StatusBadge
                    variant={fu.status === 'MISSED' ? 'danger' : fu.status === 'SCHEDULED' ? 'warning' : 'success'}
                    label={fu.status}
                    size="sm"
                  />
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function VitalCell({ icon, label, value, unit }: { icon: React.ReactNode; label: string; value: string | number; unit: string }) {
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span className="text-text-muted">{icon}</span>
      <span className="text-text-muted">{label}:</span>
      <span className="font-mono font-semibold text-text-primary">{value}</span>
      <span className="text-text-muted">{unit}</span>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="glass-card p-12 text-center flex flex-col items-center gap-3 border-dashed border-border">
      <FileText size={32} className="text-text-muted opacity-30" />
      <p className="text-sm text-text-muted">{message}</p>
    </div>
  );
}
