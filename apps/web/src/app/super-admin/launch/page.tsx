import { StructuredPlaceholder } from '@/components/ui/StructuredPlaceholder';
import { Layers } from 'lucide-react';

export const metadata = {
  title: 'Launch Panel · Super Admin · Clinic OS',
};

export default function SuperAdminLaunchPage() {
  return (
    <StructuredPlaceholder
  icon={<Layers size={26} />}
      moduleName="Clinic Launch & Integration Panel"
      tagline="Primary deployment portal for instantiating new clinics"
      accentColor="rose"
      purpose="The primary deployment portal for onboarding new clinics onto the platform. Handles physical-to-system configuration mapping, device registration, initial user provisioning seeds, EMR migration workflows, and go-live checklists. Operates at the infrastructure layer above day-to-day clinic administration."
      currentPaths={[
        { label: 'Platform Console', href: '/super-admin' },
        { label: 'Clinics', href: '/super-admin/clinics' },
      ]}
      futureIntent="Phase 2 will deliver a guided multi-step clinic onboarding wizard, system-health pre-flight checks, configuration snapshot versioning, and automated integration test runners. The route is reserved to ensure no sidebar refactoring is needed at launch."
    />
  );
}
