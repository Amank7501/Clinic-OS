'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Bell, AlertTriangle, CheckCircle, Info, X, BellOff, PhoneCall, Receipt, Clock } from 'lucide-react';
import { useNotifications, type ClinicNotification } from '@/hooks/useNotifications';
import { clsx } from 'clsx';

// ─── Icon map per type ───────────────────────────────────────────────────────
const TYPE_ICON: Record<string, any> = {
  MUST_CALL: PhoneCall,
  BILLING_PENDING: Receipt,
  UNPAID_DUES: AlertTriangle,
  FOLLOWUP_RETURN: Clock,
  FOLLOWUP_OVERDUE: Clock,
  PATIENT_READY: CheckCircle,
  OUTCOME_UPDATE: Info,
  UNPAID_AGING: AlertTriangle,
  WAIVER_RISK: AlertTriangle,
  SECURITY_ALERT: AlertTriangle,
};

const URGENCY_STYLES: Record<string, string> = {
  HIGH:   'border-l-status-danger bg-status-danger/5',
  MEDIUM: 'border-l-status-warning bg-status-warning/5',
  LOW:    'border-l-border bg-surface-3/50',
};

const URGENCY_ICON_STYLES: Record<string, string> = {
  HIGH:   'text-status-danger',
  MEDIUM: 'text-status-warning',
  LOW:    'text-text-muted',
};

function NotifItem({
  notif,
  isRead,
  onRead,
  onNavigate,
}: {
  notif: ClinicNotification;
  isRead: boolean;
  onRead: () => void;
  onNavigate: () => void;
}) {
  const Icon = TYPE_ICON[notif.type] ?? Info;

  const handleClick = () => {
    onRead();
    onNavigate();
  };

  return (
    <div
      onClick={handleClick}
      className={clsx(
        'relative flex items-start gap-3 px-4 py-3 border-l-[3px] cursor-pointer',
        'hover:bg-surface-2 transition-colors group',
        URGENCY_STYLES[notif.urgency],
        isRead ? 'opacity-60' : 'opacity-100'
      )}
    >
      {/* Unread dot */}
      {!isRead && (
        <span className="absolute top-4 right-4 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
      )}

      {/* Icon */}
      <div className={clsx('shrink-0 mt-0.5', URGENCY_ICON_STYLES[notif.urgency])}>
        <Icon size={14} />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 pr-4">
        <p className="text-[12px] font-semibold text-text-primary leading-snug">{notif.title}</p>
        <p className="text-[11px] text-text-secondary mt-0.5 leading-snug">{notif.body}</p>
        <p className="text-[10px] text-text-muted mt-1 font-mono">
          {new Date(notif.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
        </p>
      </div>
    </div>
  );
}

// ─── Main Panel ──────────────────────────────────────────────────────────────
interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const router = useRouter();
  const { notifications, unreadCount, isRead, markRead, markAllRead } = useNotifications();

  const highUrgency = notifications.filter(n => n.urgency === 'HIGH');
  const rest = notifications.filter(n => n.urgency !== 'HIGH');

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop to close on outside click */}
          <div className="fixed inset-0 z-40" onClick={onClose} />

          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="absolute right-0 top-10 w-[360px] z-50 glass-card overflow-hidden flex flex-col"
            style={{ maxHeight: '520px' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-2/60 shrink-0">
              <div className="flex items-center gap-2">
                <Bell size={13} className="text-accent" />
                <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-accent text-white text-[10px] font-bold leading-none">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); markAllRead(); }}
                    className="text-[10px] text-text-muted hover:text-accent transition-colors font-medium"
                  >
                    Mark all read
                  </button>
                )}
              </div>
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 divide-y divide-border/50">
              {notifications.length === 0 ? (
                <div className="py-12 flex flex-col items-center gap-3 text-text-muted">
                  <BellOff size={28} className="opacity-40" />
                  <p className="text-xs text-center">All clear — no active alerts.</p>
                </div>
              ) : (
                <>
                  {/* High urgency section */}
                  {highUrgency.length > 0 && (
                    <>
                      <div className="px-4 py-1.5 bg-status-danger/10">
                        <span className="text-[9px] font-bold uppercase tracking-widest text-status-danger">
                          Requires Immediate Action
                        </span>
                      </div>
                      {highUrgency.map(n => (
                        <NotifItem
                          key={n.key}
                          notif={n}
                          isRead={isRead(n.key)}
                          onRead={() => markRead(n.key)}
                          onNavigate={() => { router.push(n.href); onClose(); }}
                        />
                      ))}
                    </>
                  )}

                  {/* Medium / low section */}
                  {rest.length > 0 && (
                    <>
                      {highUrgency.length > 0 && (
                        <div className="px-4 py-1.5 bg-surface-3/50">
                          <span className="text-[9px] font-bold uppercase tracking-widest text-text-muted">
                            Other Alerts
                          </span>
                        </div>
                      )}
                      {rest.map(n => (
                        <NotifItem
                          key={n.key}
                          notif={n}
                          isRead={isRead(n.key)}
                          onRead={() => markRead(n.key)}
                          onNavigate={() => { router.push(n.href); onClose(); }}
                        />
                      ))}
                    </>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="px-4 py-2 border-t border-border bg-surface-2/60 shrink-0">
                <p className="text-[9px] text-text-muted text-center">
                  Refreshes every 30s · Click any item to navigate
                </p>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Bell trigger (exported for TopNav) ─────────────────────────────────────
export function NotificationBell() {
  const { unreadCount } = useNotifications();
  return { unreadCount };
}
