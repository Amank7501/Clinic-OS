import { StructuredPlaceholder } from '@/components/ui/StructuredPlaceholder';
import { Activity } from 'lucide-react';

export const metadata = {
  title: 'Queue · Receptionist · Clinic OS',
};

export default function ReceptionistQueuePage() {
  return (
    <StructuredPlaceholder
  icon={<Activity size={26} />}
      moduleName="Advanced Queue Operations"
      tagline="Dedicated queue control centre beyond live dashboard flow"
      accentColor="amber"
      purpose="A standalone advanced queue management module. Provides queue history, position override controls, multi-queue support for specialist clinics, inter-department routing, and end-of-day queue analytics. The live queue flow currently runs inside the receptionist dashboard."
      currentPaths={[
        { label: 'Receptionist Dashboard', href: '/receptionist/dashboard' },
      ]}
      futureIntent="Phase 2 will deliver a full queue operations panel with drag-and-drop prioritisation, auto-routing rules, token printing integrations, and queue performance metrics. The route is reserved to ensure zero sidebar changes are required at launch."
    />
  );
}
