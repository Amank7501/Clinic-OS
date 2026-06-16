'use client';

import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { QueueChip } from '@/components/ui/StatusBadge';
import { useDoctorData } from '@/hooks/useDoctorData';
import { Skeleton } from '@/components/ui/Skeleton';
import { Clock, Stethoscope, Activity } from 'lucide-react';
import Link from 'next/link';
import clsx from 'clsx';

export default function DoctorQueuePage() {
  const { useDoctorQueue } = useDoctorData();
  const { data: queue, isLoading } = useDoctorQueue();

  const waiting = queue?.filter(q => q.status === 'WAITING') || [];
  const inRoom = queue?.filter(q => q.status === 'IN_ROOM') || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-1 flex items-center gap-3">
          <Activity className="text-accent" /> My Queue
        </h1>
        <p className="body-sm text-text-muted mt-1">
          Expanded queue view. In-room patients and upcoming waitlist.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glass-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-status-warning/10 border border-status-warning/30 flex items-center justify-center">
            <Clock className="text-status-warning" size={22} />
          </div>
          <div>
            <div className="text-2xl font-black text-text-primary">{waiting.length}</div>
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">Waiting</div>
          </div>
        </div>
        <div className="glass-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/30 flex items-center justify-center">
            <Stethoscope className="text-accent" size={22} />
          </div>
          <div>
            <div className="text-2xl font-black text-text-primary">{inRoom.length}</div>
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">In Room</div>
          </div>
        </div>
      </div>

      {/* In Room */}
      {inRoom.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-accent mb-3">Currently In Room</h3>
          <div className="space-y-3">
            {inRoom.map(q => (
              <Link href={`/doctor/consultation/${q.id}`} key={q.id}>
                <Card padding="md" className="flex items-center justify-between border-l-4 border-l-accent hover:border-accent/60 transition-all cursor-pointer group">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center font-bold text-accent text-lg">
                      {q.queueNumber}
                    </div>
                    <div>
                      <div className="font-bold text-text-primary group-hover:text-accent transition-colors">{q.patientName}</div>
                      <div className="text-xs text-text-muted">
                        {q.vitalsCaptured ? '✓ Vitals recorded' : '⚠ Vitals pending'}
                      </div>
                    </div>
                  </div>
                  <QueueChip state="active" />
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Waiting List */}
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-text-muted mb-3">Waiting</h3>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : waiting.length === 0 ? (
          <div className="glass-card p-10 text-center text-text-muted">
            Queue is empty. No patients waiting.
          </div>
        ) : (
          <div className="space-y-3">
            {waiting.map((q, idx) => (
              <Link href={`/doctor/consultation/${q.id}`} key={q.id}>
                <Card padding="md" className={clsx("flex items-center justify-between hover:border-accent/40 transition-all cursor-pointer group",
                  idx === 0 && "border-accent/30"
                )}>
                  <div className="flex items-center gap-4">
                    <div className={clsx(
                      "w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg",
                      idx === 0 ? "bg-accent/20 text-accent" : "bg-surface-2 text-text-muted"
                    )}>
                      {q.queueNumber}
                    </div>
                    <div>
                      <div className="font-bold text-text-primary group-hover:text-accent transition-colors">{q.patientName}</div>
                      <div className="text-xs text-text-muted">
                        {q.pendingFollowUpContext && <span className="text-status-warning">⚠ {q.pendingFollowUpContext}</span>}
                        {!q.pendingFollowUpContext && (q.vitalsCaptured ? '✓ Ready for consult' : 'Vitals not yet captured')}
                      </div>
                    </div>
                  </div>
                  <QueueChip state={idx === 0 ? 'pending' : 'pending'} />
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
