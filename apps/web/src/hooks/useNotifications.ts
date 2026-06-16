'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useClinicStore } from '@/stores/clinicStore';
import { useAuthStore } from '@/stores/authStore';
import { useCallback, useEffect, useState } from 'react';

export interface ClinicNotification {
  key: string;
  type: string;
  title: string;
  body: string;
  href: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  createdAt: string;
}

const READ_STORAGE_KEY = (userId: string) => `clinic-os-notif-read-${userId}`;

function getReadKeys(userId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY(userId));
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadKeys(userId: string, keys: Set<string>) {
  if (typeof window === 'undefined') return;
  // Keep max 200 keys to avoid unbounded growth
  const arr = [...keys].slice(-200);
  localStorage.setItem(READ_STORAGE_KEY(userId), JSON.stringify(arr));
}

export function useNotifications() {
  const { activeClinicId } = useClinicStore();
  const { user } = useAuthStore();
  const [readKeys, setReadKeys] = useState<Set<string>>(new Set());

  // Load read keys from localStorage on mount
  useEffect(() => {
    if (user?.id) setReadKeys(getReadKeys(user.id));
  }, [user?.id]);

  const { data: notifications = [], refetch } = useQuery({
    queryKey: ['notifications', activeClinicId, user?.id],
    queryFn: () => api.get<ClinicNotification[]>(`/notifications`),
    enabled: !!activeClinicId && !!user?.id,
    refetchInterval: 30_000, // poll every 30s for near-real-time feel
    staleTime: 20_000,
  });

  const unreadCount = notifications.filter(n => !readKeys.has(n.key)).length;

  const markRead = useCallback((key: string) => {
    if (!user?.id) return;
    setReadKeys(prev => {
      const next = new Set(prev);
      next.add(key);
      saveReadKeys(user.id!, next);
      return next;
    });
  }, [user?.id]);

  const markAllRead = useCallback(() => {
    if (!user?.id) return;
    const allKeys = new Set(notifications.map(n => n.key));
    setReadKeys(prev => {
      const next = new Set([...prev, ...allKeys]);
      saveReadKeys(user.id!, next);
      return next;
    });
  }, [user?.id, notifications]);

  const isRead = (key: string) => readKeys.has(key);

  return { notifications, unreadCount, isRead, markRead, markAllRead, refetch };
}
