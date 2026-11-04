import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import type { MasterItem, Me, Notification, Summary, User } from '../lib/types';

import { ME_KEY } from '../lib/queryClient';
export { ME_KEY };

// null = belum login (401). Error lain (server mati) tetap dilempar.
export const useMe = () =>
  useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return await api<Me>('/auth/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2,
    staleTime: Infinity,
  });

// Hanya dipanggil di dalam layout (setelah login), jadi data pasti ada.
export const useCurrentUser = () => useMe().data!;

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { identifier: string; password: string }) => api<{ user: User }>('/auth/login', { body }),
    onSuccess: async () => {
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      await qc.invalidateQueries({ queryKey: ME_KEY });
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('/auth/logout', { body: {} }),
    onSettled: () => {
      qc.clear();
      qc.setQueryData(ME_KEY, null);
    },
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { oldPassword: string; newPassword: string }) => api<{ user: User }>('/auth/change-password', { body }),
    onSuccess: ({ user }) => qc.setQueryData<Me | null>(ME_KEY, (old) => (old ? { ...old, user } : old)),
  });
}

export const useLocations = () => useQuery({ queryKey: ['locations'], queryFn: () => api<MasterItem[]>('/locations'), staleTime: 60_000 });
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api<MasterItem[]>('/categories'), staleTime: 60_000 });

export const useSummary = () => useQuery({ queryKey: ['summary'], queryFn: () => api<Summary>('/dashboard/summary') });

export const useNotifications = (limit = 50) =>
  useQuery({
    queryKey: ['notifications', limit],
    queryFn: () => api<{ items: Notification[]; unreadCount: number }>(`/notifications?limit=${limit}`),
  });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | 'all') => api(id === 'all' ? '/notifications/read-all' : `/notifications/${id}/read`, { body: {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

// FR-LAY-05: polling ringan /sync/version; semua data lain di-refetch hanya bila versi berubah.
export function useSync(intervalMs: number) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['sync'],
    queryFn: () => api<{ version: string }>('/sync/version'),
    refetchInterval: intervalMs,
    refetchIntervalInBackground: false,
    retry: false,
  });
  const last = useRef<string | undefined>(undefined);
  const version = q.data?.version;
  useEffect(() => {
    if (version && last.current && version !== last.current) {
      qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== 'sync' && x.queryKey[0] !== 'me' });
    }
    last.current = version;
  }, [version, qc]);
  return q;
}
