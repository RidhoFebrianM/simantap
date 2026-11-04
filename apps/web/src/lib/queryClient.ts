import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

// Modul tersendiri agar HMR pada App.tsx tidak membuat QueryClient baru (cache lama terputus).
export const ME_KEY = ['me'] as const;

// Sesi berakhir di request mana pun → kembali ke layar login; 403 "wajib ganti password" → muat ulang profil.
const onApiError = (e: Error) => {
  if (!(e instanceof ApiError)) return;
  if (e.status === 401) queryClient.setQueryData(ME_KEY, null);
  if (e.status === 403 && e.message.includes('mengganti password')) queryClient.invalidateQueries({ queryKey: ME_KEY });
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onApiError }),
  mutationCache: new MutationCache({ onError: onApiError }),
  defaultOptions: { queries: { staleTime: 5_000, retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2 } },
});
