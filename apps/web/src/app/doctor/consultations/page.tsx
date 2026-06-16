'use client';

import { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { useAuthStore } from '@/stores/authStore';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card } from '@/components/ui/Card';
import { SkeletonTable } from '@/components/ui/Skeleton';
import {
  Stethoscope, Search, X, FileText, Clock, Pill, CalendarCheck,
  AlertTriangle, User, Activity, Receipt, ChevronRight, Lock,
  CheckCircle, Phone, ShieldCheck, AlarmClock, Loader2, Filter, RefreshCcw
} from 'lucide-react';
import { clsx } from 'clsx';

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

interface ConsultationSummary {
  id: string;
  appointmentId: string;
  patientName: string;
  patientPhone: string | null;
  diagnosis: string | null;
  notes: string | null;
  completedAt: string;
  followUpStatus: string | null;
  followUpDate: string | null;
  followUpNotes: string | null;
  prescriptionGenerated: boolean;
  invoiceStatus: string | null;
}

interface ConsultationDetail {
  id: string;
  status: string;
  completedAt: string;
  symptoms: string | null;
  examination: string | null;
  diagnosis: string | null;
  advice: string | null;
  notes: string | null;
  patient: { id: string; fullName: string; phone: string; dateOfBirth: string | null } | null;
  vitals: { bp: string | null; pulse: number | null; temp: number | null; weight: number | null; oxygenSat: number | null } | null;
  prescription: { id: string; items: { medicineName: string; dosage: string; frequency: string; duration: string; route: string | null; instructions: string | null }[] } | null;
  followUp: { status: string; scheduledFor: string | null; notes: string | null; cancelReason: string | null } | null;
  invoice: { status: string; total: number; paid: number } | null;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
function age(dob: string | null) {
  if (!dob) return null;
  return `${Math.floor((Date.now() - new Date(dob).getTime()) / (1000 * 3600 * 24 * 365.25))}Y`;
}

// Detail Drawer
function ConsultationDetailDrawer({ consultationId, open, onClose, clinicId }: {
  consultationId: string | null; open: boolean; onClose: () => void; clinicId: string;
}) {
  const { data: detail, isLoading } = useQuery<ConsultationDetail>({
    queryKey: ['consultation', 'detail', consultationId],
    queryFn: () => api.get(`/consultation/history/${consultationId}`),
    enabled: !!consultationId && open,
  });

  return (
    <>
      <div className={clsx('fixed inset-0 bg-black/50 z-40 transition-opacity duration-300', open ? 'opacity-100' : 'opacity-0 pointer-events-none')} onClick={onClose} />
      <div className={clsx('fixed inset-y-0 right-0 z-50 w-full max-w-2xl bg-surface-1 border-l border-border shadow-2xl flex flex-col transition-transform duration-300 ease-out', open ? 'translate-x-0' : 'translate-x-full')}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center">
              <Stethoscope size={16} className="text-accent" />
            </div>
            <div>
              <h2 className="font-bold text-text-primary">Consultation Record</h2>
              <div className="flex items-center gap-2 text-[11px] text-text-muted">
                <Lock size={10} /><span>Read-only · Completed record</span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost h-8 w-8 rounded-lg p-0 flex items-center justify-center"><X size={16} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {isLoading ? <SkeletonTable rows={5} cols={2} /> : !detail ? (
            <div className="text-center text-text-muted py-16"><FileText size={40} className="mx-auto mb-3 opacity-30" /><p>Failed to load details.</p></div>
          ) : (
            <>
              <div className="glass-card p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-surface-2 border border-border flex items-center justify-center shrink-0">
                  <User size={20} className="text-text-muted" />
                </div>
                <div>
                  <div className="font-bold text-text-primary text-lg">{detail.patient?.fullName}</div>
                  <div className="flex items-center gap-3 text-sm text-text-muted mt-0.5">
                    {detail.patient?.phone && <span className="flex items-center gap-1"><Phone size={11}/>{detail.patient.phone}</span>}
                    {detail.patient?.dateOfBirth && <span>{age(detail.patient.dateOfBirth)} old</span>}
                  </div>
                </div>
                <div className="ml-auto text-right text-xs text-text-muted">
                  <div className="font-medium text-text-primary">{fmtDate(detail.completedAt)}</div>
                  <div>{fmtTime(detail.completedAt)}</div>
                </div>
              </div>

              {detail.vitals && (
                <DrawerSection icon={<Activity size={14}/>} title="Vitals at Visit">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {detail.vitals.bp && <VitalChip label="BP" value={detail.vitals.bp} unit="mmHg" />}
                    {detail.vitals.pulse && <VitalChip label="Pulse" value={detail.vitals.pulse} unit="bpm" />}
                    {detail.vitals.temp && <VitalChip label="Temp" value={detail.vitals.temp} unit="°C" />}
                    {detail.vitals.weight && <VitalChip label="Weight" value={detail.vitals.weight} unit="kg" />}
                    {detail.vitals.oxygenSat && <VitalChip label="SpO2" value={detail.vitals.oxygenSat} unit="%" />}
                  </div>
                </DrawerSection>
              )}

              <DrawerSection icon={<Stethoscope size={14}/>} title="Clinical Findings">
                <div className="space-y-3">
                  <ClinicalField label="Symptoms" value={detail.symptoms} />
                  <ClinicalField label="Examination" value={detail.examination} />
                  <ClinicalField label="Diagnosis" value={detail.diagnosis} highlight />
                  <ClinicalField label="Advice" value={detail.advice} />
                  <ClinicalField label="Notes" value={detail.notes} />
                </div>
              </DrawerSection>

              {detail.prescription && detail.prescription.items.length > 0 && (
                <DrawerSection icon={<Pill size={14}/>} title="Prescription" badge={<StatusBadge variant="success" label="ISSUED" size="sm" />}>
                  <div className="space-y-2">
                    {detail.prescription.items.map((item, i) => (
                      <div key={i} className="p-3 bg-surface-2 rounded-lg border border-border">
                        <div className="font-semibold text-text-primary">{item.medicineName}</div>
                        <div className="text-xs text-text-muted mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                          <span>Dose: {item.dosage}</span>
                          <span>Freq: {item.frequency}</span>
                          <span>Duration: {item.duration}</span>
                          {item.route && <span>Route: {item.route}</span>}
                        </div>
                        {item.instructions && <div className="text-xs text-text-muted mt-1 italic">Note: {item.instructions}</div>}
                      </div>
                    ))}
                  </div>
                </DrawerSection>
              )}

              {detail.followUp && (
                <DrawerSection icon={<CalendarCheck size={14}/>} title="Follow-Up">
                  {detail.followUp.status === 'SCHEDULED' ? (
                    <div className="p-3 bg-status-warning/5 border border-status-warning/20 rounded-lg space-y-1">
                      <div className="flex items-center gap-2 text-status-warning font-semibold text-sm"><AlarmClock size={14}/>Follow-up Scheduled</div>
                      {detail.followUp.scheduledFor && <div className="text-sm text-text-secondary">Due: {fmtDate(detail.followUp.scheduledFor)}</div>}
                      {detail.followUp.notes && <div className="text-xs text-text-muted">{detail.followUp.notes}</div>}
                    </div>
                  ) : detail.followUp.status === 'NOT_REQUIRED' ? (
                    <div className="p-3 bg-status-success/5 border border-status-success/20 rounded-lg flex items-center gap-2">
                      <CheckCircle size={14} className="text-status-success"/>
                      <span className="text-sm text-status-success font-medium">No follow-up required</span>
                    </div>
                  ) : (
                    <div className="text-sm text-text-muted">Status: {detail.followUp.status}</div>
                  )}
                </DrawerSection>
              )}

              {detail.invoice && (
                <DrawerSection icon={<Receipt size={14}/>} title="Billing">
                  <div className={clsx('p-3 rounded-lg border flex items-center justify-between', detail.invoice.status === 'PAID' ? 'bg-status-success/5 border-status-success/20' : 'bg-status-warning/5 border-status-warning/20')}>
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={14} className={detail.invoice.status === 'PAID' ? 'text-status-success' : 'text-status-warning'}/>
                      <span className="font-semibold text-sm">{detail.invoice.status}</span>
                    </div>
                    <div className="text-sm font-mono">Rs.{detail.invoice.paid.toFixed(2)} / Rs.{detail.invoice.total.toFixed(2)}</div>
                  </div>
                </DrawerSection>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

function DrawerSection({ icon, title, badge, children }: { icon: React.ReactNode; title: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-accent">{icon}</span>
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">{title}</h3>
        {badge}
      </div>
      {children}
    </div>
  );
}

function VitalChip({ label, value, unit }: { label: string; value: string | number; unit: string }) {
  return (
    <div className="p-3 bg-surface-2 border border-border rounded-lg text-center">
      <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1">{label}</div>
      <div className="font-mono font-bold text-text-primary">{value}</div>
      <div className="text-[10px] text-text-muted">{unit}</div>
    </div>
  );
}

function ClinicalField({ label, value, highlight }: { label: string; value: string | null | undefined; highlight?: boolean }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">{label}</div>
      <div className={clsx('text-sm p-3 rounded-lg border', highlight ? 'bg-accent/5 border-accent/20 text-text-primary font-semibold' : 'bg-surface-2 border-border text-text-secondary')}>{value}</div>
    </div>
  );
}

// Filter chip label maps
const DATE_LABELS: Record<string, string> = { today: 'Today', week: 'Past 7 Days', month: 'Past 30 Days' };
const FU_LABELS: Record<string, string> = { REQUIRED: 'Follow-up Required', MUST_CALL: 'Must Call', NOT_REQUIRED: 'No Follow-up' };
const RX_LABELS: Record<string, string> = { YES: 'Rx Issued', NO: 'No Rx' };

// Filter option sets
const DATE_OPTIONS = [['all','All Time'],['today','Today'],['week','Past 7 Days'],['month','Past 30 Days']];
const FU_OPTIONS = [['all','Any'],['REQUIRED','Required'],['MUST_CALL','Must Call'],['NOT_REQUIRED','None']];
const RX_OPTIONS = [['all','Any'],['YES','Issued'],['NO','None']];

function FilterGroup({ label, options, value, onChange }: { label: string; options: string[][]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-2">{label}</label>
      <div className="grid grid-cols-2 gap-2">
        {options.map(([val, lbl]) => (
          <button key={val} onClick={() => onChange(val)}
            className={clsx('text-xs font-semibold h-8 rounded-lg border transition-all',
              value === val ? 'bg-accent text-white border-accent' : 'bg-surface-2 border-border text-text-secondary hover:border-accent/40')}>
            {lbl}
          </button>
        ))}
      </div>
    </div>
  );
}

// Main Page
export default function DoctorConsultationsPage() {
  const { activeClinicId } = useClinicStore();
  const { user } = useAuthStore();

  const [searchInput, setSearchInput] = useState('');
  const search = useDebounce(searchInput, 350);
  const [dateRange, setDateRange] = useState('all');
  const [followUp, setFollowUp] = useState('all');
  const [rx, setRx] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openDetail = useCallback((id: string) => { setSelectedId(id); setDrawerOpen(true); }, []);
  const closeDetail = useCallback(() => setDrawerOpen(false), []);
  const resetAll = useCallback(() => {
    setSearchInput(''); setDateRange('all'); setFollowUp('all'); setRx('all'); setFilterOpen(false);
  }, []);

  const activeFilterCount = (dateRange !== 'all' ? 1 : 0) + (followUp !== 'all' ? 1 : 0) + (rx !== 'all' ? 1 : 0);
  const hasAnyFilter = !!searchInput || activeFilterCount > 0;

  const { data: consultations, isLoading } = useQuery<ConsultationSummary[]>({
    queryKey: ['doctor', 'consultations', activeClinicId, user?.id, search, dateRange, followUp, rx],
    queryFn: () => {
      const params = new URLSearchParams();
      params.append('doctorId', user?.id || '');
      if (search) params.append('search', search);
      if (dateRange !== 'all') params.append('dateRange', dateRange);
      if (followUp !== 'all') params.append('followUp', followUp);
      if (rx !== 'all') params.append('rx', rx);
      return api.get(`/consultation/history?${params.toString()}`);
    },
    enabled: !!activeClinicId && !!user?.id,
    staleTime: 30_000,
  });

  return (
    <div className="space-y-5 max-w-4xl pb-20">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="heading-1 flex items-center gap-3"><Stethoscope className="text-accent" /> Consultation History</h1>
          <p className="body-sm text-text-muted mt-1">All completed consultations — click any record to review full clinical context.</p>
        </div>
        {consultations && consultations.length > 0 && (
          <div className="text-xs text-text-muted font-medium shrink-0">{consultations.length} record{consultations.length !== 1 ? 's' : ''}</div>
        )}
      </div>

      {/* Compact Toolbar */}
      <div className="relative">
        <div className="flex items-center gap-3">
          {/* Search — medium width, not full */}
          <div className="relative flex-1 max-w-sm">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              id="consultation-search"
              type="text"
              placeholder="Search patient / diagnosis / phone..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              onKeyDown={e => e.key === 'Escape' && setSearchInput('')}
              className="w-full bg-surface-2 border border-border focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all rounded-xl h-10 pl-9 pr-9 text-sm font-medium"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {searchInput !== search || isLoading
                ? <Loader2 size={14} className="text-accent animate-spin" />
                : searchInput
                  ? <button onClick={() => setSearchInput('')} className="text-text-muted hover:text-text-primary transition-colors"><X size={14} /></button>
                  : null}
            </div>
          </div>

          {/* Filters toggle */}
          <button
            id="consultation-filters-toggle"
            onClick={() => setFilterOpen(v => !v)}
            className={clsx(
              'flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold border transition-all',
              filterOpen || activeFilterCount > 0
                ? 'bg-accent text-white border-accent shadow-md'
                : 'bg-surface-2 border-border text-text-secondary hover:border-accent/40 hover:text-text-primary'
            )}
          >
            <Filter size={14} />
            Filters
            {activeFilterCount > 0 && (
              <span className="text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold bg-white text-accent">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Reset — only visible when filters active */}
          {hasAnyFilter && (
            <button onClick={resetAll} className="flex items-center gap-1.5 h-10 px-3 rounded-xl text-sm font-semibold text-text-muted hover:text-text-primary border border-border bg-surface-2 transition-all">
              <RefreshCcw size={13} /> Reset
            </button>
          )}
        </div>

        {/* Filter Popover */}
        {filterOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setFilterOpen(false)} />
            <div className="absolute top-[calc(100%+8px)] left-0 z-30 w-80 bg-surface-1 border border-border rounded-2xl shadow-2xl p-5 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">Refine Results</span>
                <button onClick={() => setFilterOpen(false)} className="text-text-muted hover:text-text-primary"><X size={14} /></button>
              </div>
              <FilterGroup label="Date Range" options={DATE_OPTIONS} value={dateRange} onChange={setDateRange} />
              <FilterGroup label="Follow-Up Status" options={FU_OPTIONS} value={followUp} onChange={setFollowUp} />
              <FilterGroup label="Prescription" options={RX_OPTIONS} value={rx} onChange={setRx} />
              {activeFilterCount > 0 && (
                <button onClick={resetAll} className="w-full h-9 text-xs font-semibold text-text-muted hover:text-text-primary border border-border rounded-lg flex items-center justify-center gap-2 hover:border-accent/40 transition-all">
                  <RefreshCcw size={12} /> Clear all filters
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {dateRange !== 'all' && (
            <span className="flex items-center gap-1.5 text-[11px] font-semibold bg-accent/10 text-accent border border-accent/20 rounded-full px-3 py-1">
              {DATE_LABELS[dateRange]}
              <button onClick={() => setDateRange('all')} className="hover:opacity-70 transition-opacity"><X size={11} /></button>
            </span>
          )}
          {followUp !== 'all' && (
            <span className="flex items-center gap-1.5 text-[11px] font-semibold bg-accent/10 text-accent border border-accent/20 rounded-full px-3 py-1">
              {FU_LABELS[followUp] || followUp}
              <button onClick={() => setFollowUp('all')} className="hover:opacity-70 transition-opacity"><X size={11} /></button>
            </span>
          )}
          {rx !== 'all' && (
            <span className="flex items-center gap-1.5 text-[11px] font-semibold bg-accent/10 text-accent border border-accent/20 rounded-full px-3 py-1">
              {RX_LABELS[rx] || rx}
              <button onClick={() => setRx('all')} className="hover:opacity-70 transition-opacity"><X size={11} /></button>
            </span>
          )}
        </div>
      )}

      {/* Results */}
      {isLoading ? (
        <Card padding="md"><SkeletonTable rows={5} cols={3} /></Card>
      ) : !consultations || consultations.length === 0 ? (
        <div className="glass-card p-14 text-center border-dashed border-border flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-surface-2 border border-border flex items-center justify-center">
            <FileText size={24} className="text-text-muted opacity-50" />
          </div>
          <div>
            <p className="font-semibold text-text-primary">
              {hasAnyFilter ? 'No consultations match these filters' : 'No completed consultations yet'}
            </p>
            <p className="text-sm text-text-muted mt-1">
              {hasAnyFilter ? 'Try adjusting your search or removing some filters.' : 'Consultations will appear here once patients are seen.'}
            </p>
          </div>
          {hasAnyFilter && (
            <button onClick={resetAll} className="flex items-center gap-2 text-sm font-semibold text-accent hover:underline">
              <RefreshCcw size={13} /> Reset all filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {consultations.map(c => (
            <button key={c.id} id={`consultation-row-${c.id}`} onClick={() => openDetail(c.id)} className="w-full text-left">
              <Card padding="md" className="flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-accent/40 transition-all cursor-pointer group border-l-4 border-l-transparent hover:border-l-accent">
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
                    <Stethoscope className="text-accent" size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-text-primary group-hover:text-accent transition-colors truncate">{c.patientName}</div>
                    {c.diagnosis
                      ? <p className="text-sm text-text-secondary border-l-2 border-border pl-2 mt-1 truncate">{c.diagnosis}</p>
                      : <p className="text-xs text-text-muted italic mt-1">No diagnosis recorded</p>}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {c.followUpStatus === 'SCHEDULED' && <StatusBadge variant="warning" label="FOLLOW-UP" size="sm" />}
                      {c.followUpStatus === 'MISSED' && (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-status-danger bg-status-danger/10 border border-status-danger/30 px-2 py-0.5 rounded">
                          <AlertTriangle size={10} /> MISSED
                        </span>
                      )}
                      {c.prescriptionGenerated && <StatusBadge variant="success" label="RX" size="sm" />}
                      {c.invoiceStatus === 'PAID' && <StatusBadge variant="success" label="BILLED" size="sm" />}
                      {c.invoiceStatus && c.invoiceStatus !== 'PAID' && <StatusBadge variant="warning" label="BILLING" size="sm" />}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-medium text-text-primary">{fmtDate(c.completedAt)}</div>
                    <div className="flex items-center gap-1 text-[11px] text-text-muted justify-end mt-0.5"><Clock size={10} /> {fmtTime(c.completedAt)}</div>
                  </div>
                  <ChevronRight size={16} className="text-text-muted group-hover:text-accent transition-colors" />
                </div>
              </Card>
            </button>
          ))}
        </div>
      )}

      <ConsultationDetailDrawer consultationId={selectedId} open={drawerOpen} onClose={closeDetail} clinicId={activeClinicId!} />
    </div>
  );
}
