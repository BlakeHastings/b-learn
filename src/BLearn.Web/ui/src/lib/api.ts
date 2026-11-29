// Thin client for the blearn HTTP API. Types are hand-written for now; they mirror the C# read models.

export interface StoreInfo {
  path: string;
  name: string;
  root: string;
  private: boolean;
  conceptsByStatus: Record<string, number>;
}

export interface Session {
  store: StoreInfo | null;
  version: string;
  exe: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    let message = text || res.statusText;
    try {
      message = JSON.parse(text).message ?? message;
    } catch {}
    throw new ApiError(res.status, message);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  session: () => request<Session>("GET", "/api/session"),
};
