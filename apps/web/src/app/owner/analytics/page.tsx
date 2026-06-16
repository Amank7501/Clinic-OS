'use client';

import { Card } from '@/components/ui/Card';
import { Download, FileSpreadsheet, ShieldAlert, BadgeDollarSign, HeartHandshake } from 'lucide-react';
import { useBillingData } from '@/hooks/useBillingData';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { toast } from 'sonner';

export default function OperationalExportCenter() {
  const { activeClinicId } = useClinicStore();

  const downloadCSV = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      toast.info('No data available for export in this category.');
      return;
    }
    
    // Extract headers
    const headers = Object.keys(data[0]);
    
    // Convert array of objects to CSV
    const csvRows = [];
    csvRows.push(headers.join(',')); // Add header row
    
    for (const row of data) {
      const values = headers.map(header => {
        const val = row[header];
        // Wrap in quotes if it contains comma or newline
        const escaped = ('' + val).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }
    
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportCourtesyWaivers = async () => {
    try {
      const res = await api.get<any[]>(`/owner/dashboard/waivers/drill-down?clinicId=${activeClinicId}`);
      downloadCSV(res, 'courtesy_waiver_report');
    } catch (e) {
      toast.error('Failed to export Courtesy Waivers.');
    }
  };

  const handleExportUnpaidAging = async () => {
    try {
       // Since getLeakageIndicators returns an object, we map the unpaidAging to rows
      const res = await api.get<any>(`/owner/dashboard/leakage-indicators?clinicId=${activeClinicId}`);
      const agingData = res?.unpaidAging;
      if (!agingData) return downloadCSV([], '');

      const rows = [
         { category: '0 - 7 Days', count: agingData['0_7_days'].count, totalAmount: agingData['0_7_days'].amount },
         { category: '8 - 30 Days', count: agingData['8_30_days'].count, totalAmount: agingData['8_30_days'].amount },
         { category: '30+ Days', count: agingData['30_plus_days'].count, totalAmount: agingData['30_plus_days'].amount }
      ];
      downloadCSV(rows, 'unpaid_aging_report');
    } catch (e) {
      toast.error('Failed to export Unpaid Aging.');
    }
  };

  const handleExportRecovery = async () => {
    try {
      const res = await api.get<any>(`/owner/dashboard/recovery-visibility?clinicId=${activeClinicId}`);
      downloadCSV([res], 'monthly_recovery_report');
    } catch (e) {
      toast.error('Failed to export Recovery Report.');
    }
  };

  const handleExportMustCall = async () => {
    try {
      const res = await api.get<any[]>(`/owner/dashboard/escalations?clinicId=${activeClinicId}`);
      
      const flatData = res.map(e => ({
         patientId: e.patient.id,
         patientName: e.patient.fullName,
         patientPhone: e.patient.phone,
         scheduledFor: e.scheduledFor,
         overdueHrs: e.overdueHrs,
         notes: e.notes,
         unclaimed: e.unclaimed ? 'YES' : 'NO',
         assignedReceptionist: e.assignedReceptionist || 'NONE'
      }));

      downloadCSV(flatData, 'must_call_unresolved_report');
    } catch (e) {
      toast.error('Failed to export MUST_CALL list.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
          Operational Export Center
        </h1>
        <p className="body-sm text-text-muted mt-1">
          Download raw, unaudited operational CSVs. No vanity analytics. Just ground truth.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
         <Card padding="lg" className="flex flex-col h-full border border-border bg-surface hover:border-accent/50 transition-colors">
            <div className="flex items-center gap-4 mb-4">
               <div className="w-12 h-12 rounded-xl bg-status-warning/10 text-status-warning flex items-center justify-center">
                  <HeartHandshake size={24} />
               </div>
               <div>
                 <h3 className="text-lg font-bold text-text-primary">Courtesy Waiver Report</h3>
                 <p className="text-sm text-text-muted">All staff-granted discounts and corrections.</p>
               </div>
            </div>
            <div className="mt-auto pt-6">
               <button onClick={handleExportCourtesyWaivers} className="w-full btn-secondary py-3 flex justify-center items-center gap-2">
                 <Download size={16}/> Export CSV
               </button>
            </div>
         </Card>

         <Card padding="lg" className="flex flex-col h-full border border-border bg-surface hover:border-accent/50 transition-colors">
            <div className="flex items-center gap-4 mb-4">
               <div className="w-12 h-12 rounded-xl bg-status-danger/10 text-status-danger flex items-center justify-center">
                  <BadgeDollarSign size={24} />
               </div>
               <div>
                 <h3 className="text-lg font-bold text-text-primary">Unpaid Aging Report</h3>
                 <p className="text-sm text-text-muted">Outstanding invoices bracketed by 7, 30, and 30+ days.</p>
               </div>
            </div>
            <div className="mt-auto pt-6">
               <button onClick={handleExportUnpaidAging} className="w-full btn-secondary py-3 flex justify-center items-center gap-2">
                 <Download size={16}/> Export CSV
               </button>
            </div>
         </Card>

         <Card padding="lg" className="flex flex-col h-full border border-border bg-surface hover:border-accent/50 transition-colors">
            <div className="flex items-center gap-4 mb-4">
               <div className="w-12 h-12 rounded-xl bg-status-success/10 text-status-success flex items-center justify-center">
                  <FileSpreadsheet size={24} />
               </div>
               <div>
                 <h3 className="text-lg font-bold text-text-primary">Monthly Recovery Report</h3>
                 <p className="text-sm text-text-muted">Total overdue invoices successfully collected.</p>
               </div>
            </div>
            <div className="mt-auto pt-6">
               <button onClick={handleExportRecovery} className="w-full btn-secondary py-3 flex justify-center items-center gap-2">
                 <Download size={16}/> Export CSV
               </button>
            </div>
         </Card>

         <Card padding="lg" className="flex flex-col h-full border border-border bg-surface hover:border-accent/50 transition-colors">
            <div className="flex items-center gap-4 mb-4">
               <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                  <ShieldAlert size={24} />
               </div>
               <div>
                 <h3 className="text-lg font-bold text-text-primary">MUST_CALL Unresolved</h3>
                 <p className="text-sm text-text-muted">List of neglected, highly critical doctor escalations.</p>
               </div>
            </div>
            <div className="mt-auto pt-6">
               <button onClick={handleExportMustCall} className="w-full btn-secondary py-3 flex justify-center items-center gap-2 border-accent text-accent hover:bg-accent/10">
                 <Download size={16}/> Export CSV
               </button>
            </div>
         </Card>
      </div>
    </div>
  );
}
