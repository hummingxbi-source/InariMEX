/** El Worker no guarda estado: cada cliente vive lo que dura una petición. */
export const opcionesSinEstado = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;
