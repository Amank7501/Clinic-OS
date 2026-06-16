import { StructuredPlaceholder } from '@/components/ui/StructuredPlaceholder';
import { CreditCard } from 'lucide-react';

export const metadata = {
  title: 'Billing · Clinic Owner · Clinic OS',
};

export default function OwnerBillingPage() {
  return (
    <StructuredPlaceholder
  icon={<CreditCard size={26} />}
      moduleName="Owner Billing Module"
      tagline="Deep financial inspection and reconciliation layer"
      accentColor="emerald"
      purpose="A dedicated financial deep-dive module for clinic owners. Enables line-item invoice inspection, payment reconciliation, tax summary exports, refund workflows, and revenue ledger views. Complements the high-level billing visibility available in the analytics and dashboard modules."
      currentPaths={[
        { label: 'Owner Dashboard', href: '/owner/dashboard' },
        { label: 'Analytics', href: '/owner/analytics' },
      ]}
      futureIntent="Phase 2 will deliver a full billing ledger with invoice drill-down, GST/tax breakdowns, monthly close workflows, and one-click financial exports. The route is reserved to eliminate future navigation refactoring."
    />
  );
}
