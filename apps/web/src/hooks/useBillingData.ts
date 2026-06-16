'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { toast } from 'sonner';

export type AdjustmentType = 'STAFF_COURTESY' | 'CORRECTION' | 'PROMOTIONAL' | 'OTHER';

export interface InvoiceLineItem {
  id: string;
  description: string;
  amount: number;
}

export interface InvoiceAdjustment {
  id: string;
  type: AdjustmentType;
  amount: number; // Negative subtracts from total
  reason: string;
  approvedBy: string; // Doctor or Manager ID
  createdAt: string;
}

export interface PaymentEntry {
  id: string;
  method: 'CASH' | 'UPI' | 'CARD';
  amount: number;
  timestamp: string;
}

export interface InvoiceDetails {
  id: string;
  patientId: string;
  patientName: string;
  subTotal: number;
  total: number;
  balanceDue: number;
  status: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'VOID' | 'REFUNDED';
  lineItems: InvoiceLineItem[];
  adjustments: InvoiceAdjustment[];
  payments: PaymentEntry[];
  issuedAt?: string;
  auditTrail: any[]; // Used for drill-downs
}

export interface BillingAlert {
  id: string;
  invoiceId?: string;
  appointmentId?: string;
  patientName: string;
  amount: number;
  type: 'UNPAID_PRIOR' | 'MISSING_INVOICE' | 'DELIVERY_FAILED' | 'PARTIAL_PAYMENT';
  description: string;
  invoiceStatus?: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID';
  timestamp: string;
}

export interface OwnerDashboardMetrics {
  founderROI: {
     recoveredThisMonth: number;
     followUpsConverted: number;
     duesIntercepted: number;
  },
  leakage: {
     abandonedReady: number;
     consultsWithoutInvoice: number;
     unpaidAging: number;
     courtesyOveruseAmount: number;
  },
  accountability: {
     mustCallUnresolved: number;
     receptionistLeaderboard: { id: string; name: string; recoveredAmount: number; mustCallsCleared: number }[]
  },
  auditEvents: {
     id: string;
     type: 'WAIVER' | 'CORRECTION' | 'MUST_CALL_IGNORE' | 'IMPERSONATION';
     who: string;
     why: string;
     when: string;
     severity: 'HIGH' | 'MEDIUM' | 'LOW';
  }[];
}

export function useBillingData() {
  const { activeClinicId } = useClinicStore();
  const queryClient = useQueryClient();

  const useInvoiceContext = (invoiceId: string) => 
    useQuery({
      queryKey: ['invoice', invoiceId],
      queryFn: () => api.get<InvoiceDetails>(`/billing/invoice/${invoiceId}`),
      enabled: !!invoiceId,
    });

  const useInvoiceByAppointment = (appointmentId: string) =>
    useQuery({
      queryKey: ['invoice', 'by-appointment', appointmentId],
      queryFn: () => api.get<InvoiceDetails>(`/billing/by-appointment/${appointmentId}`),
      enabled: !!appointmentId,
    });

  const useOwnerMetrics = () =>
    useQuery({
      queryKey: ['owner', 'metrics', activeClinicId],
      queryFn: () => api.get<OwnerDashboardMetrics>(`/owner/metrics?clinicId=${activeClinicId}`),
      enabled: !!activeClinicId,
      refetchInterval: 30000,
    });

  const issueInvoiceMutation = useMutation({
    mutationFn: (invoiceId: string) => api.post(`/billing/invoice/${invoiceId}/issue`),
    onSuccess: (_, invoiceId) => {
      toast.success('Invoice locked & issued successfully.');
      queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });
    }
  });

  const applyAdjustmentMutation = useMutation({
    mutationFn: ({ invoiceId, payload }: { invoiceId: string, payload: { type: AdjustmentType, amount: number, reason: string, approvedBy: string } }) => 
      api.post(`/billing/invoice/${invoiceId}/adjustment`, payload),
    onSuccess: (_, { invoiceId }) => {
      toast.success('Adjustment mapped strictly to ledger.');
      queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'metrics'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Adjustment rejected')
  });

  const recordPaymentMutation = useMutation({
    mutationFn: ({ invoiceId, payments }: { invoiceId: string, payments: { method: string, amount: number }[] }) => 
      api.post(`/billing/invoice/${invoiceId}/payment`, { payments }),
    onSuccess: (_, { invoiceId }) => {
      toast.success('Payment recorded successfully.');
      queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });
      queryClient.invalidateQueries({ queryKey: ['invoice', 'by-appointment'] });
      queryClient.invalidateQueries({ queryKey: ['billing', 'signals'] });
      queryClient.invalidateQueries({ queryKey: ['queue'] }); // Force dashboard refresh

    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Payment failed. Please retry.')
  });

  const useBillingSignals = () =>
    useQuery({
      queryKey: ['billing', 'signals', activeClinicId],
      queryFn: () => api.get<BillingAlert[]>(`/billing/signals?clinicId=${activeClinicId}`),
      enabled: !!activeClinicId,
      refetchInterval: 15000,
    });

  return {
    useInvoiceContext,
    useInvoiceByAppointment,
    useOwnerMetrics,
    issueInvoiceMutation,
    applyAdjustmentMutation,
    recordPaymentMutation,
    useBillingSignals
  };
}
