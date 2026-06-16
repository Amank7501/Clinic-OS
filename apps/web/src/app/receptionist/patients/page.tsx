'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  Search, User, Clock, FileText, Activity, AlertTriangle,
  Phone, Mail, Calendar, Receipt, UserPlus, ArrowRight,
  ChevronRight, RefreshCw, PhoneCall, Stethoscope, CreditCard, X, Edit2
} from 'lucide-react';
import { useReceptionistData } from '@/hooks/useReceptionistData';
import { Skeleton } from '@/components/ui/Skeleton';
import { WalkInFlowModal } from '@/components/receptionist/WalkInFlowModal';
import { EditPatientModal } from '@/components/receptionist/EditPatientModal';
import { VitalsEntryDrawer } from '@/components/receptionist/VitalsEntryDrawer';
import { clsx } from 'clsx';

// ─── Status config ──────────────────────────────────────────────────────────

const APPT_STATUS: Record<string, { variant: string; label: string }> = {
  SCHEDULED: { variant: 'info', label: 'Scheduled' },
  CHECKED_IN: { variant: 'success', label: 'Checked In' },
  COMPLETED: { variant: 'muted', label: 'Completed' },
  CANCELLED: { variant: 'danger', label: 'Cancelled' },
  NO_SHOW: { variant: 'warning', label: 'No Show' },
};

const INVOICE_STATUS: Record<string, { variant: string; label: string }> = {
  DRAFT: { variant: 'muted', label: 'Draft' },
  ISSUED: { variant: 'warning', label: 'Issued' },
  PARTIALLY_PAID: { variant: 'warning', label: 'Partial' },
  PAID: { variant: 'success', label: 'Paid' },
  VOID: { variant: 'danger', label: 'Void' },
};

const FOLLOWUP_STATUS: Record<string, { variant: string; label: string }> = {
  SCHEDULED: { variant: 'info', label: 'Scheduled' },
  REMINDER_SENT: { variant: 'info', label: 'Reminded' },
  COMPLETED: { variant: 'success', label: 'Done' },
  MISSED: { variant: 'danger', label: 'Missed' },
  CANCELLED: { variant: 'muted', label: 'Cancelled' },
  NOT_REQUIRED: { variant: 'muted', label: 'N/A' },
};

// ─── Patient List Item ───────────────────────────────────────────────────────

function PatientListItem({
  patient,
  selected,
  onClick,
}: {
  patient: any;
  selected: boolean;
  onClick: () => void;
}) {
  const apptStatus = patient.latestAppointment
    ? APPT_STATUS[patient.latestAppointment.status] ?? { variant: 'muted', label: patient.latestAppointment.status }
    : null;

  const hasPendingFollowUp = patient.pendingFollowUp?.status === 'SCHEDULED' || patient.pendingFollowUp?.status === 'MISSED';
  const hasDues = patient.unpaidDues > 0;

  return (
    <button
      onClick={onClick}
      className={clsx(
        'w-full text-left px-3 py-3 rounded-xl border transition-all group relative',
        selected
          ? 'bg-accent/10 border-accent shadow-glow-sm'
          : 'bg-surface-1 hover:bg-surface-2 border-border hover:border-accent/30'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={clsx('text-sm font-semibold truncate', selected ? 'text-accent' : 'text-text-primary')}>
              {patient.fullName}
            </span>
            {hasDues && (
              <span className="shrink-0 inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-status-danger-bg text-status-danger border border-status-danger/20">
                DUE
              </span>
            )}
            {patient.pendingFollowUp?.status === 'MISSED' && (
              <AlertTriangle size={11} className="shrink-0 text-status-danger" />
            )}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5 flex items-center gap-1">
            <Phone size={9} /> {patient.phone}
          </div>
        </div>
        {apptStatus && (
          <StatusBadge variant={apptStatus.variant as any} label={apptStatus.label} size="sm" />
        )}
      </div>

      {patient.latestAppointment && (
        <div className="text-[10px] text-text-muted mt-1.5 flex items-center gap-1">
          <Calendar size={9} />
          {new Date(patient.latestAppointment.scheduledAt).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short',
          })}
          {patient.latestAppointment.type === 'WALK_IN' && (
            <span className="ml-1 text-status-warning font-semibold">· Walk-In</span>
          )}
        </div>
      )}

      {hasPendingFollowUp && (
        <div className="text-[10px] text-status-warning mt-1 flex items-center gap-1">
          <PhoneCall size={9} />
          Follow-up {patient.pendingFollowUp.status === 'MISSED' ? 'MISSED' : `due ${new Date(patient.pendingFollowUp.scheduledFor).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
        </div>
      )}
      {patient.latestAppointment?.vitalsStatus && (
        <div className="mt-1 flex items-center gap-1">
           <Activity size={9} className="text-status-info" />
           <span className="text-[10px] font-semibold text-text-secondary">
             Vitals: {
               patient.latestAppointment.vitalsStatus === 'COMPLETED' ? <span className="text-status-success">Completed</span> :
               patient.latestAppointment.vitalsStatus === 'PARTIAL' ? <span className="text-status-warning">Partial</span> :
               <span className="text-status-danger">Missing</span>
             }
           </span>
        </div>
      )}
    </button>
  );
}

// ─── Patient Detail Panel ────────────────────────────────────────────────────

function PatientDetailPanel({ history, isLoading, onNewWalkIn, onGoToBilling, onCheckIn, onEditProfile, onEditVitals, checkingInId }: {
  history: any;
  isLoading: boolean;
  onNewWalkIn: (patientId: string) => void;
  onGoToBilling: (appointmentId: string) => void;
  onCheckIn: (appointmentId: string) => void;
  onEditProfile: () => void;
  onEditVitals: (appointmentId: string) => void;
  checkingInId: string | null;
}) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!history) return null;

  const { patient, summary } = history;

  return (
    <div className="space-y-5 animate-fade-in">

      {/* ── Profile Header ── */}
      <Card padding="md">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
              <User size={24} className="text-accent" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-text-primary">{patient.fullName}</h2>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <span className="text-sm text-text-muted flex items-center gap-1">
                  <Phone size={12} /> {patient.phone}
                </span>
                {patient.email && (
                  <span className="text-sm text-text-muted flex items-center gap-1">
                    <Mail size={12} /> {patient.email}
                  </span>
                )}
                {patient.dateOfBirth && (
                  <span className="text-sm text-text-muted flex items-center gap-1">
                    <Calendar size={12} />
                    {new Date(patient.dateOfBirth).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick actions */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={onEditProfile}
              className="btn-secondary text-xs h-8 px-3 flex items-center gap-1"
            >
              <Edit2 size={13} /> Edit Profile
            </button>
            <button
              onClick={() => onNewWalkIn(patient.id)}
              className="btn-primary text-xs h-8 px-3 flex items-center gap-1"
            >
              <UserPlus size={13} /> New Walk-In
            </button>
            {patient.appointments?.[0]?.invoices?.[0]?.id && (
              <button
                onClick={() => onGoToBilling(patient.appointments[0].id)}
                className="btn-secondary text-xs h-8 px-3 flex items-center gap-1"
              >
                <Receipt size={13} /> View Billing
              </button>
            )}
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5 pt-4 border-t border-border">
          {[
            {
              label: 'Total Visits',
              value: summary.totalVisits,
              icon: Activity,
              color: 'text-accent',
            },
            {
              label: 'Last Visit',
              value: summary.lastVisit
                ? new Date(summary.lastVisit).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                : 'Never',
              icon: Clock,
              color: 'text-text-muted',
            },
            {
              label: 'Unpaid Dues',
              value: `₹${summary.unpaidDues.toFixed(0)}`,
              icon: CreditCard,
              color: summary.unpaidDues > 0 ? 'text-status-danger' : 'text-status-success',
            },
            {
              label: 'Missed F/U',
              value: summary.missedFollowUps,
              icon: AlertTriangle,
              color: summary.missedFollowUps > 0 ? 'text-status-danger' : 'text-text-muted',
            },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-2 p-2 bg-surface-2 rounded-lg border border-border">
              <s.icon size={15} className={s.color} />
              <div>
                <p className="text-sm font-bold text-text-primary">{s.value}</p>
                <p className="text-[10px] text-text-muted uppercase tracking-wider">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Appointment + Consultation Timeline ── */}
      <Card padding="md">
        <CardHeader title="Visit Timeline" icon={FileText} />
        {patient.appointments?.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-6">No visits recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {patient.appointments?.map((appt: any) => {
              const sc = APPT_STATUS[appt.status] ?? { variant: 'muted', label: appt.status };
              const hasInvoice = appt.invoices?.length > 0;
              const invoicePaid = hasInvoice && appt.invoices[0]?.status === 'PAID';
              const consultationCompleted = appt.consultation?.status === 'COMPLETED';
              const isToday = new Date(appt.scheduledAt).toDateString() === new Date().toDateString();
              const isScheduled = appt.status === 'SCHEDULED' || appt.status === 'PENDING';
              const canCheckIn = isToday && isScheduled;
              // Show checkout CTA when consultation is done but invoice not yet opened
              const needsCheckout = consultationCompleted && !hasInvoice;

              return (
                <div key={appt.id} className={clsx(
                  'p-3 rounded-lg border',
                  needsCheckout
                    ? 'bg-status-danger/5 border-status-danger/30'
                    : 'bg-surface-2 border-border'
                )}>
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-text-primary">
                          {new Date(appt.scheduledAt).toLocaleDateString('en-IN', {
                            weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
                          })}
                        </span>
                        <span className="text-xs text-text-muted">
                          {new Date(appt.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <StatusBadge variant={sc.variant as any} label={sc.label} size="sm" />
                        {appt.type === 'WALK_IN' && (
                          <StatusBadge variant="warning" label="Walk-In" size="sm" />
                        )}
                        {needsCheckout && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-status-danger-bg text-status-danger border border-status-danger/20">
                            <CreditCard size={9} /> CHECKOUT PENDING
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-text-muted mt-1 flex items-center gap-1">
                        <Stethoscope size={10} /> {appt.doctorName}
                      </div>
                      {appt.chiefComplaint && (
                        <p className="text-xs text-text-secondary mt-1">
                          Chief complaint: {appt.chiefComplaint}
                        </p>
                      )}
                      {appt.consultation?.diagnosis && (
                        <p className="text-xs text-accent mt-1 font-medium">
                          Diagnosis: {appt.consultation.diagnosis}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {appt.queueEntry && (
                        <>
                          <span className="text-[10px] font-mono text-status-success bg-status-success-bg px-2 py-1 rounded border border-status-success/20 flex items-center gap-1">
                            Checked-In (Token {appt.queueEntry.tokenNumber})
                          </span>
                          <button
                            onClick={() => onEditVitals(appt.id)}
                            className="btn-secondary text-[10px] h-6 px-2 py-0 flex items-center gap-1"
                          >
                            <Activity size={10} /> Edit Vitals
                          </button>
                        </>
                      )}
                      {!appt.queueEntry && canCheckIn && (
                        <button
                          onClick={() => onCheckIn(appt.id)}
                          disabled={checkingInId === appt.id}
                          className="btn-primary text-[10px] h-6 px-2 py-0 min-w-[95px] flex justify-center items-center"
                        >
                          {checkingInId === appt.id ? 'Generating...' : 'Generate Token'}
                        </button>
                      )}
                      {/* Checkout CTA: consultation done, no invoice yet */}
                      {needsCheckout && (
                        <button
                          onClick={() => onGoToBilling(appt.id)}
                          className="btn-danger text-[10px] h-7 px-3 flex items-center gap-1 animate-pulse-slow"
                        >
                          <CreditCard size={11} /> Checkout
                        </button>
                      )}
                      {/* Invoice opened — differentiate PAID vs outstanding */}
                      {hasInvoice && invoicePaid && (
                        <button
                          onClick={() => onGoToBilling(appt.id)}
                          className="text-xs text-status-success hover:opacity-80 flex items-center gap-1 transition-colors"
                        >
                          <Receipt size={12} /> View Receipt <ChevronRight size={12} />
                        </button>
                      )}
                      {hasInvoice && !invoicePaid && (
                        <button
                          onClick={() => onGoToBilling(appt.id)}
                          className="text-xs text-status-warning hover:text-accent flex items-center gap-1 transition-colors font-semibold"
                        >
                          <CreditCard size={12} /> Collect <ChevronRight size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ── Invoice History ── */}
      {patient.invoices?.length > 0 && (
        <Card padding="md">
          <CardHeader title="Invoice History" icon={Receipt} />
          <div className="space-y-2">
            {patient.invoices.map((inv: any) => {
              const is = INVOICE_STATUS[inv.status] ?? { variant: 'muted', label: inv.status };
              return (
                <div key={inv.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-surface-2 border border-border">
                  <div>
                    <span className="text-sm font-mono font-semibold text-text-primary">{inv.invoiceNumber}</span>
                    {inv.items?.length > 0 && (
                      <p className="text-[11px] text-text-muted mt-0.5">
                        {inv.items.map((i: any) => i.description).join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-text-primary">₹{inv.totalAmount.toFixed(0)}</p>
                      {inv.outstandingAmount > 0 && (
                        <p className="text-[10px] text-status-danger">Due: ₹{inv.outstandingAmount.toFixed(0)}</p>
                      )}
                    </div>
                    <StatusBadge variant={is.variant as any} label={is.label} size="sm" />
                    <button
                      onClick={() => onGoToBilling(
                        patient.appointments?.find((a: any) => a.invoices?.some((i: any) => i.id === inv.id))?.id
                      )}
                      className="text-accent hover:text-accent-soft transition-colors"
                      title="Open billing"
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ── Consultation History ── */}
      {patient.appointments?.filter((a: any) => a.consultation).length > 0 && (
        <Card padding="md">
          <CardHeader title="Consultation History" icon={Stethoscope} />
          <div className="space-y-4">
            {patient.appointments.filter((a: any) => a.consultation).map((appt: any) => {
              const c = appt.consultation;
              return (
                <div key={c.id} className="p-3 rounded-xl bg-surface-2 border border-border">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-text-muted flex items-center gap-1.5">
                      <Clock size={12} />
                      {new Date(appt.scheduledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    <StatusBadge variant={c.status === 'COMPLETED' ? 'success' : 'muted'} label={c.status} size="sm" />
                  </div>
                  
                  {c.diagnosis && (
                    <div className="mb-2">
                      <span className="text-[10px] text-text-muted uppercase tracking-wider block mb-0.5">Diagnosis</span>
                      <p className="text-sm text-text-primary font-medium">{c.diagnosis}</p>
                    </div>
                  )}

                  {c.symptoms && (
                    <div className="mb-2">
                      <span className="text-[10px] text-text-muted uppercase tracking-wider block mb-0.5">Symptoms</span>
                      <p className="text-sm text-text-secondary">{c.symptoms}</p>
                    </div>
                  )}

                  {c.notes && (
                    <div className="mb-3">
                      <span className="text-[10px] text-text-muted uppercase tracking-wider block mb-0.5">Doctor Notes</span>
                      <p className="text-sm text-text-secondary italic bg-surface-1 p-2 rounded">{c.notes}</p>
                    </div>
                  )}

                  {c.prescriptions?.length > 0 && c.prescriptions[0]?.items?.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border">
                      <span className="text-[10px] text-text-muted uppercase tracking-wider block mb-1">Prescription</span>
                      <div className="space-y-1">
                        {c.prescriptions[0].items.map((item: any) => (
                          <div key={item.id} className="flex flex-wrap justify-between items-center text-xs bg-surface-1 px-2 py-1.5 rounded gap-2">
                            <span className="font-semibold text-text-primary">{item.medicineName}</span>
                            <span className="text-text-muted">{item.dosage} • {item.frequency} • {item.duration}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ── Follow-Up Status ── */}
      {patient.followUps?.length > 0 && (
        <Card padding="md">
          <CardHeader title="Follow-Up History" icon={PhoneCall} />
          <div className="space-y-2">
            {patient.followUps.map((fu: any) => {
              const fs = FOLLOWUP_STATUS[fu.status] ?? { variant: 'muted', label: fu.status };
              return (
                <div key={fu.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-surface-2 border border-border">
                  <div>
                    <span className="text-sm font-semibold text-text-primary">
                      {new Date(fu.scheduledFor).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })}
                    </span>
                    {fu.notes && (
                      <p className="text-[11px] text-text-muted mt-0.5 truncate max-w-[220px]">{fu.notes}</p>
                    )}
                  </div>
                  <StatusBadge variant={fs.variant as any} label={fs.label} size="sm" />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ── Vitals History ── */}
      {patient.vitalRecords?.length > 0 && (
        <Card padding="md">
          <CardHeader title="Recent Vitals" icon={Activity} />
          <div className="space-y-2">
            {patient.vitalRecords.map((v: any, idx: number) => {
              return (
              <div key={idx} className="px-3 py-3 rounded-lg bg-surface-2 border border-border text-sm relative group">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-text-muted font-mono">
                    {new Date(v.recordedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {idx === 0 && patient.latestAppointment?.queueEntry && (
                    <button
                      onClick={() => onEditVitals(patient.latestAppointment.id)}
                      className="btn-secondary text-[10px] h-6 px-2 py-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity absolute right-3 top-2.5 bg-surface-1"
                    >
                      <Activity size={10} /> Edit Vitals
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2 text-xs font-mono bg-surface-1 p-2 rounded">
                  <span className="text-text-secondary flex flex-col gap-0.5">
                    <span className="text-[9px] text-text-muted uppercase tracking-wider">BP</span>
                    {v.bpSystolic && v.bpDiastolic ? `${v.bpSystolic}/${v.bpDiastolic}` : <span className="text-status-warning">— Pending</span>}
                  </span>
                  <span className="text-text-secondary flex flex-col gap-0.5">
                    <span className="text-[9px] text-text-muted uppercase tracking-wider">Pulse</span>
                    {v.heartRate ? `${v.heartRate} bpm` : <span className="text-status-warning">— Pending</span>}
                  </span>
                  <span className="text-text-secondary flex flex-col gap-0.5">
                    <span className="text-[9px] text-text-muted uppercase tracking-wider">Temp</span>
                    {v.temperature ? `${v.temperature}°F` : <span className="text-status-warning">— Pending</span>}
                  </span>
                  <span className="text-text-secondary flex flex-col gap-0.5">
                    <span className="text-[9px] text-text-muted uppercase tracking-wider">Weight</span>
                    {v.weight ? `${v.weight} kg` : <span className="text-status-warning">— Pending</span>}
                  </span>
                </div>
                {v.notes && <p className="text-[11px] text-text-secondary italic mt-2 py-1 px-2 border-l-2 border-border">Notes: {v.notes}</p>}
              </div>
            )})}
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function ReceptionPatientLookup() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInPatientId, setWalkInPatientId] = useState<string | null>(null);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [editPatientOpen, setEditPatientOpen] = useState(false);
  const [vitalsDrawerOpen, setVitalsDrawerOpen] = useState(false);
  const [vitalsQueueEntry, setVitalsQueueEntry] = useState<any>(null);

  const { usePatientsSearch, usePatientHistory, checkInMutation, useTodayQueue } = useReceptionistData();
  const { data: searchResults = [], isLoading: isSearching } = usePatientsSearch(debouncedSearch);
  const { data: history, isLoading: isHistoryLoading } = usePatientHistory(selectedPatientId);
  const { data: todayQueue = [] } = useTodayQueue();

  // Proper debounce — cancel previous timeout on new input
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setSearchTerm(v);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // After patient selected from search, auto-show detail
  const handleSelectPatient = (id: string) => {
    setSelectedPatientId(id);
  };

  const handleNewWalkIn = (patientId: string) => {
    setWalkInPatientId(patientId);
    setWalkInOpen(true);
  };

  const handleGoToBilling = (appointmentId: string | undefined) => {
    if (appointmentId) router.push(`/receptionist/billing/${appointmentId}`);
  };

  const handleWalkInClose = () => {
    setWalkInOpen(false);
    setWalkInPatientId(null);
    queryClient.invalidateQueries({ queryKey: ['patients', 'search'] });
    if (selectedPatientId) {
      queryClient.invalidateQueries({ queryKey: ['patients', 'history', selectedPatientId] });
    }
  };

  const handleEditVitals = (appointmentId: string) => {
    import('sonner').then(({ toast }) => {
      const entry = todayQueue.find(q => q.appointmentId === appointmentId);
      if (entry) {
        setVitalsQueueEntry(entry);
        setVitalsDrawerOpen(true);
      } else {
        toast.error('Cannot edit vitals. Ensure the patient is in today\'s queue.');
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="heading-1 flex items-center gap-3">
            <User size={26} className="text-accent" />
            Patient Records
          </h1>
          <p className="body-sm text-text-muted mt-1">
            Search, view history, manage billing, and track follow-ups from one place.
          </p>
        </div>
        <button
          onClick={() => { setWalkInPatientId(null); setWalkInOpen(true); }}
          className="btn-primary flex items-center gap-2"
        >
          <UserPlus size={15} /> Register New Patient
        </button>
      </div>

      {/* Main layout */}
      <div className="flex gap-5 h-[calc(100vh-200px)] min-h-[560px]">

        {/* ── Left: Patient List ── */}
        <div className="w-[320px] shrink-0 flex flex-col gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
            <input
              type="text"
              className="input-field pl-9 pr-9 w-full"
              placeholder="Search name or phone..."
              value={searchTerm}
              onChange={handleSearchChange}
              autoFocus
            />
            {searchTerm && (
              <button
                onClick={() => { setSearchTerm(''); setDebouncedSearch(''); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Count label */}
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] text-text-muted uppercase tracking-wider">
              {debouncedSearch.length >= 2 ? `Search results` : 'Recent patients'} · {searchResults.length}
            </span>
            <button
              onClick={() => queryClient.invalidateQueries({ queryKey: ['patients', 'search'] })}
              className="text-text-muted hover:text-accent transition-colors"
              title="Refresh"
            >
              <RefreshCw size={12} />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {isSearching ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="text-sm text-text-muted text-center py-12 flex flex-col items-center gap-2">
                <User size={32} className="opacity-20" />
                {debouncedSearch.length >= 2 ? 'No patients found.' : 'No patients registered yet.'}
              </div>
            ) : (
              searchResults.map((patient) => (
                <PatientListItem
                  key={patient.id}
                  patient={patient}
                  selected={selectedPatientId === patient.id}
                  onClick={() => handleSelectPatient(patient.id)}
                />
              ))
            )}
          </div>
        </div>

        {/* ── Right: Detail Panel ── */}
        <div className="flex-1 overflow-y-auto border-l border-border pl-5">
          {!selectedPatientId ? (
            <div className="h-full flex flex-col items-center justify-center text-text-muted gap-4">
              <div className="w-24 h-24 rounded-3xl bg-surface-2 border border-border flex items-center justify-center">
                <User size={40} className="opacity-20" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-text-primary">Select a patient</p>
                <p className="text-sm mt-1">Click any patient to view their full operational context.</p>
              </div>
            </div>
          ) : (
            <PatientDetailPanel
              history={history}
              isLoading={isHistoryLoading}
              onNewWalkIn={handleNewWalkIn}
              onGoToBilling={handleGoToBilling}
              onEditProfile={() => setEditPatientOpen(true)}
              onEditVitals={handleEditVitals}
              onCheckIn={(id) => {
                setCheckingInId(id);
                checkInMutation.mutate(id, {
                  onSettled: () => setCheckingInId(null),
                  onSuccess: () => {
                    // Update the history locally or refetch
                    if (selectedPatientId) {
                      queryClient.invalidateQueries({ queryKey: ['patients', 'history', selectedPatientId] });
                    }
                  }
                });
              }}
              checkingInId={checkingInId}
            />
          )}
        </div>
      </div>

      {/* Walk-In Modal */}
      <WalkInFlowModal
        open={walkInOpen}
        onClose={handleWalkInClose}
        patientId={walkInPatientId}
        patientName={history?.patient?.id === walkInPatientId ? history.patient.fullName : null}
      />

      <EditPatientModal
        open={editPatientOpen}
        onClose={() => setEditPatientOpen(false)}
        patient={history?.patient}
      />

      <VitalsEntryDrawer
        open={vitalsDrawerOpen}
        onClose={() => { setVitalsDrawerOpen(false); setVitalsQueueEntry(null); }}
        queueEntry={vitalsQueueEntry}
      />
    </div>
  );
}
