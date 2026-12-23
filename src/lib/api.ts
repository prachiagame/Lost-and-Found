import { ApiResponse, CreateItemPayload, ItemStatus } from '../types';

export const API_URL = (import.meta.env.VITE_API_URL || '').trim();
export const isApiConfigured = Boolean(API_URL);

async function postApi(
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ApiResponse> {
  if (!API_URL) {
    return {
      ok: false,
      error: 'VITE_API_URL is not configured. Add your Google Apps Script web app URL to .env and restart.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: 'You appear to be offline. Check your connection and try again.',
    };
  }

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `Request failed (${res.status}). Please try again.`,
      };
    }

    const data = (await res.json()) as ApiResponse;
    if (!data || typeof data.ok !== 'boolean') {
      return {
        ok: false,
        error: 'Unexpected response from the server.',
      };
    }

    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return {
      ok: false,
      error: 'Could not reach the server. Check your internet connection and API URL.',
    };
  }
}

export const api = {
  login(studentId: string, signal?: AbortSignal) {
    return postApi({ action: 'login', studentId }, signal);
  },

  list(studentId: string, signal?: AbortSignal) {
    return postApi({ action: 'list', studentId }, signal);
  },

  create(studentId: string, payload: CreateItemPayload, signal?: AbortSignal) {
    return postApi({ action: 'create', studentId, ...payload }, signal);
  },

  like(studentId: string, id: string) {
    return postApi({ action: 'like', studentId, id });
  },

  comment(studentId: string, id: string, name: string, text: string) {
    return postApi({ action: 'comment', studentId, id, name, text });
  },

  report(studentId: string, id: string) {
    return postApi({ action: 'report', studentId, id });
  },

  resolve(studentId: string, id: string, pin: string) {
    return postApi({ action: 'resolve', studentId, id, pin });
  },

  notify(studentId: string, id: string, name: string, email: string, text: string) {
    return postApi({ action: 'notify', studentId, id, name, email, text });
  },

  adminList(key: string, signal?: AbortSignal) {
    return postApi({ action: 'adminList', key }, signal);
  },

  adminStatus(key: string, id: string, status: ItemStatus) {
    return postApi({ action: 'adminStatus', key, id, status });
  },

  adminDelete(key: string, id: string) {
    return postApi({ action: 'adminDelete', key, id });
  },

  adminDeleteComment(key: string, id: string) {
    return postApi({ action: 'adminDeleteComment', key, id });
  },
};
