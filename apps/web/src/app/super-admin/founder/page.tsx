import { StructuredPlaceholder } from '@/components/ui/StructuredPlaceholder';
import { BarChart3 } from 'lucide-react';

export const metadata = {
  title: 'Founder View · Clinic OS',
};

export default function FounderViewPage() {
  return (
    <StructuredPlaceholder
  icon={<BarChart3 size={26} />}
      moduleName="Founder View"
      tagline="Strategic execution visibility for platform founders"
      accentColor="violet"
      purpose="A high-trust execution layer for platform founders. Provides cross-clinic health scores, cohort-level KPI aggregations, burn/growth metrics, and strategic annotations that sit above the operational Super Admin console. Designed for board-level reporting and investor transparency workflows."
      currentPaths={[
        { label: 'Platform Console', href: '/super-admin' },
        { label: 'Audit Explorer', href: '/super-admin/audit' },
      ]}
      futureIntent="Phase 2 will deliver founder-scoped dashboards with multi-clinic rollups, revenue trajectory charts, patient acquisition funnels, and exportable investor report packs. The route is reserved so navigation structure requires zero changes at launch."
    />
  );
}
