'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary text-sm px-4 py-2">
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={
              variant === 'danger'
                ? 'btn-danger'
                : variant === 'warning'
                ? 'btn-secondary border-status-warning/40 text-status-warning hover:bg-status-warning-bg'
                : 'btn-primary'
            }
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Processing…
              </span>
            ) : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <div className={
          variant === 'danger'
            ? 'w-10 h-10 rounded-full bg-status-danger-bg border border-status-danger/20 flex items-center justify-center shrink-0 mt-1'
            : 'w-10 h-10 rounded-full bg-status-warning-bg border border-status-warning/20 flex items-center justify-center shrink-0 mt-1'
        }>
          {variant === 'danger' ? (
            <Trash2 size={16} className="text-status-danger" />
          ) : (
            <AlertTriangle size={16} className="text-status-warning" />
          )}
        </div>
        <div>
          <h3 className="heading-3 mb-1">{title}</h3>
          <p className="body-sm">{description}</p>
        </div>
      </div>
    </Modal>
  );
}
