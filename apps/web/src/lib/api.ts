export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

// fetch JSON ke /api; error server ({ error }) dilempar sebagai ApiError berpesan Bahasa Indonesia.
export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
      headers: opts.body === undefined || opts.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
      body: opts.body instanceof FormData ? opts.body : opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, 'Tidak dapat terhubung ke server');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Terjadi kesalahan (${res.status})`, data.fields);
  return data as T;
}
