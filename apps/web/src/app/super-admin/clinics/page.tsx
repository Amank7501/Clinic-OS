'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Building2, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/Skeleton';

export default function ClinicsList() {
  const { data: clinics, isLoading } = useQuery({
    queryKey: ['super-admin', 'clinics'],  // Matches useExpansionMatrix cache key
    queryFn: () => api.get<any[]>('/super-admin/clinics')
  });


  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
          <Building2 className="text-accent" /> Clinic Roster
        </h1>
        <p className="body-sm text-text-muted mt-1">
          Deep diagnostic inspection list. Track all system deployments and pilot health natively.
        </p>
      </div>

      <div className="grid gap-4">
         {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
         ) : clinics?.length === 0 ? (
            <div className="glass-card p-12 text-center text-text-muted">No clinics deployed.</div>
         ) : (
            clinics?.map(c => {
               const pilot = c.pilots?.[0];
               return (
                 <Link href={`/super-admin/clinics/${c.id}`} key={c.id}>
                    <Card padding="md" className="flex items-center justify-between hover:border-accent/50 transition-colors cursor-pointer group">
                       <div className="space-y-1">
                         <div className="flex items-center gap-2">
                           <h3 className="font-bold text-lg text-text-primary">{c.name}</h3>
                           <StatusBadge variant={c.subscriptionStatus === 'ACTIVE' ? 'success' : 'warning'} label={c.subscriptionStatus} size="sm" />
                           {pilot && <StatusBadge variant={pilot.status === 'ACTIVE' ? 'purple' : 'muted'} label={`PILOT: ${pilot.status}`} size="sm" />}
                         </div>
                         <div className="text-sm text-text-muted">
                           {c.address?.city || 'No City'} • Tier: {c.tier}
                         </div>
                       </div>
                       <div className="text-text-muted group-hover:text-accent transition-colors">
                          <ArrowRight />
                       </div>
                    </Card>
                 </Link>
               );
            })
         )}
      </div>
    </div>
  );
}
