export const queryKeys = {
  // Auth
  me: ['me'] as const,

  // Patients
  patients: (clinicId: string) => ['patients', clinicId] as const,
  patient: (id: string) => ['patient', id] as const,

  // Appointments
  appointments: (clinicId: string, date?: string) =>
    ['appointments', clinicId, date] as const,
  appointment: (id: string) => ['appointment', id] as const,

  // Queue
  queue: (clinicId: string) => ['queue', clinicId] as const,
  queueMetrics: (clinicId: string) => ['queue-metrics', clinicId] as const,

  // Consultation
  consultations: (clinicId: string) => ['consultations', clinicId] as const,
  consultation: (id: string) => ['consultation', id] as const,

  // Billing
  billing: (clinicId: string) => ['billing', clinicId] as const,
  invoice: (id: string) => ['invoice', id] as const,

  // Audit
  auditLog: (clinicId: string) => ['audit-log', clinicId] as const,

  // Governance
  governance: () => ['governance'] as const,
  governanceMembers: (clinicId: string) => ['governance-members', clinicId] as const,
} as const;
