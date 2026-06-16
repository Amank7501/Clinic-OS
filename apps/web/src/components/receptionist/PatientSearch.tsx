'use client';

import { useState, useEffect } from 'react';
import { Command } from 'cmdk';
import { Search, UserPlus, AlertCircle, Plus } from 'lucide-react';
import { useReceptionistData } from '@/hooks/useReceptionistData';
import { SkeletonRow } from '../ui/Skeleton';
import { clsx } from 'clsx';
import { StatusBadge } from '../ui/StatusBadge';

interface PatientSearchProps {
  onSelect: (patientId: string) => void;
  onCreateNew: (searchValue: string) => void;
}

export function PatientSearch({ onSelect, onCreateNew }: PatientSearchProps) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const { usePatientsSearch } = useReceptionistData();
  const { data: patients, isLoading } = usePatientsSearch(search);

  // Focus shortcut `/`
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  return (
    <div className="relative w-full">
      <div 
        className="flex items-center gap-3 px-4 py-3 glass-card hover:border-accent/40 cursor-text transition-colors"
        onClick={() => setOpen(true)}
      >
        <Search size={18} className="text-text-muted" />
        <span className={clsx("flex-1 text-sm", search ? "text-text-primary" : "text-text-muted")}>
          {search || 'Search patients by name or phone (Press / to focus)...'}
        </span>
        <kbd className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-surface-3 text-text-muted border border-border">
          /
        </kbd>
      </div>

      {open && (
        <div className="absolute top-0 left-0 right-0 z-50">
          {/* Backdrop for click outside */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          
          <Command
            className="relative z-50 glass-card bg-surface-1 shadow-glass overflow-hidden flex flex-col w-full"
            shouldFilter={false}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <Search size={18} className="text-accent shrink-0" />
              <Command.Input
                autoFocus
                value={search}
                onValueChange={setSearch}
                placeholder="Search patient..."
                className="flex-1 bg-transparent text-text-primary outline-none text-sm placeholder:text-text-muted"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                }}
              />
              <button onClick={() => setOpen(false)} className="text-xs text-text-muted hover:text-text-primary">ESC</button>
            </div>
            
            <Command.List className="max-h-[300px] overflow-y-auto w-full p-2">
              <Command.Empty className="py-6 text-center text-sm text-text-muted">
                {search.length < 2 ? 'Type at least 2 characters...' : 'No patients found.'}
              </Command.Empty>

              {isLoading && <SkeletonRow cols={1} />}

              {patients?.map((p) => (
                <Command.Item
                  key={p.id}
                  value={p.id}
                  onSelect={(v) => {
                    onSelect(v);
                    setOpen(false);
                  }}
                  className="flex items-center justify-between px-3 py-3 rounded-lg hover:bg-surface-3 aria-selected:bg-accent/10 aria-selected:border-accent/30 border border-transparent cursor-pointer group transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-text-primary group-aria-selected:text-accent flex items-center gap-2">
                      {p.fullName}
                      {p.unpaidDues > 0 && <AlertCircle size={14} className="text-status-danger" />}
                    </p>
                    <p className="text-xs text-text-muted mt-0.5">{p.phone} • Last visit: {p.latestAppointment ? new Date(p.latestAppointment.scheduledAt).toLocaleDateString() : 'First time'}</p>
                  </div>
                  {p.unpaidDues > 0 && (
                     <StatusBadge variant="danger" label={`Due: $${p.unpaidDues}`} size="sm" />
                  )}
                </Command.Item>
              ))}

              {search.length >= 2 && (
                <Command.Item
                  value="__CREATE__"
                  onSelect={() => {
                    onCreateNew(search);
                    setOpen(false);
                  }}
                  className="flex items-center gap-3 px-3 py-3 mt-2 rounded-lg bg-surface-2 border border-dashed border-border hover:border-accent/40 hover:bg-accent/5 aria-selected:bg-accent/10 aria-selected:border-accent/40 cursor-pointer transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-surface-3 flex items-center justify-center">
                    <UserPlus size={16} className="text-text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary flex items-center gap-1">
                      Register "{search}" <Plus size={12} className="text-text-muted" />
                    </p>
                  </div>
                </Command.Item>
              )}
            </Command.List>
          </Command>
        </div>
      )}
    </div>
  );
}
