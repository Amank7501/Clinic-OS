'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Search, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import Link from 'next/link';

export default function DoctorPatientsPage() {
  const { activeClinicId } = useClinicStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const { data: patients, isLoading } = useQuery({
    queryKey: ['doctor', 'patients', activeClinicId, debouncedSearch],
    queryFn: () => api.get<any[]>(`/patients?clinicId=${activeClinicId}&search=${debouncedSearch}`),
    enabled: !!activeClinicId,
  });

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setTimeout(() => setDebouncedSearch(e.target.value), 400);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
          <Users className="text-accent" /> My Patients
        </h1>
        <p className="body-sm text-text-muted mt-1">
          Search and view patients seen in this clinic. Select a patient for full context.
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
        <input
          type="text"
          className="input-field pl-10 w-full"
          placeholder="Search patient name or phone..."
          value={searchTerm}
          onChange={handleSearch}
        />
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <>
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </>
        ) : patients?.length === 0 ? (
          <div className="glass-card p-10 text-center text-text-muted">
            {debouncedSearch ? 'No matching patients found.' : 'No patients yet in this clinic.'}
          </div>
        ) : (
          patients?.map(p => (
            <Card key={p.id} padding="md" className="flex items-center justify-between hover:border-accent/40 transition-all group cursor-pointer">
              <div>
                <div className="font-bold text-text-primary group-hover:text-accent transition-colors">{p.fullName}</div>
                <div className="text-sm text-text-muted mt-0.5">{p.phone} {p.dateOfBirth ? `• DOB: ${new Date(p.dateOfBirth).toLocaleDateString()}` : ''}</div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/doctor/patients/${p.id}`}
                  className="btn-secondary text-xs h-7 px-3"
                >
                  View History
                </Link>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
