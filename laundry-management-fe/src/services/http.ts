import { ApiError } from '@/lib/api-error';
import { env } from '@/lib/env';
import { getSession } from '@/lib/session';

interface ErrorBody {
  code?: string;
  message?: string;
  error?: { code?: string; message?: string };
}

/**
 * Thin typed fetch wrapper for the future Atasi backend.
 * Attaches the session token, normalises error shapes into ApiError and expects JSON back.
 */
export async function httpRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const session = getSession();
  const headers = new Headers(init?.headers);
  headers.set('Accept', 'application/json');
  if (init?.body) headers.set('Content-Type', 'application/json');
  if (session) headers.set('Authorization', `Bearer ${session.id}`);

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'We couldn’t reach the Atasi server. Check your connection and try again.', 0);
  }

  if (!response.ok) {
    let code = `HTTP_${response.status}`;
    let message = 'Something went wrong. Please try again.';
    try {
      const body = (await response.json()) as ErrorBody;
      code = body.code ?? body.error?.code ?? code;
      message = body.message ?? body.error?.message ?? message;
    } catch {
      /* non-JSON error body — keep the defaults */
    }
    throw new ApiError(code, message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
