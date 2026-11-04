import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Status, WorkflowAction } from '@simantap/shared';
import { api, ApiError } from '../lib/api';
import type { MasterItem, MaterialDetail, MaterialListItem, Me, Notification, Page, Summary, User } from '../lib/types';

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

export const useMaterial = (id: string) => useQuery({ queryKey: ['materials', 'detail', id], queryFn: () => api<MaterialDetail>(`/materials/${id}`) });

export const useMaterialQueue = (status: Status) =>
  useQuery({ queryKey: ['materials', 'queue', status], queryFn: () => api<Page<MaterialListItem>>(`/materials?status=${status}&pageSize=100&order=asc`) });

// Semua data kecuali profil & master di-refetch setelah perubahan.
export const invalidateData = (qc: QueryClient) =>
  qc.invalidateQueries({ predicate: (q) => !['me', 'locations', 'categories'].includes(q.queryKey[0] as string) });

const ACTION_MSG: Record<WorkflowAction, string> = {
  validate: 'Validasi tersimpan, usulan diteruskan ke Manajemen',
  approve: 'Usulan disetujui',
  reject: 'Usulan ditolak',
  execute: 'Proses SIMANTAP selesai',
};

export function useWorkflow(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, body }: { action: WorkflowAction; body: object }) => api<MaterialDetail>(`/materials/${id}/${action}`, { body }),
    onSuccess: (_d, { action }) => {
      toast.success(ACTION_MSG[action]);
      invalidateData(qc);
    },
  });
}

// Buka modal detail di atas halaman saat ini (pola "background location").
export function useOpenMaterial() {
  const navigate = useNavigate();
  const location = useLocation();
  return (id: string, tab?: 'detail' | 'timeline' | 'action') =>
    navigate(`/materials/${id}`, { state: { background: (location.state as { background?: unknown } | null)?.background ?? location, tab } });
}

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
