export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, ''),
  useMock: (import.meta.env.VITE_USE_MOCK ?? 'true').toLowerCase() !== 'false',
} as const;
