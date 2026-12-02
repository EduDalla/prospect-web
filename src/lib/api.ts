import { ApiError, type AuthTokensResponse, type Busca, type DataResponse } from '@/types/api';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:8000/api/v1';

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let message = `Erro na requisição (${response.status})`;
  let errors: Record<string, string[]> | undefined;

  try {
    const payload = (await response.json()) as {
      message?: string;
      errors?: Record<string, string[]>;
    };
    if (payload.message) {
      message = payload.message;
    }
    if (payload.errors) {
      errors = payload.errors;
    }
  } catch {
    // Response without JSON body
  }

  return new ApiError(message, response.status, errors);
}

/**
 * Renova o access_token usando o cookie HttpOnly de refresh_token.
 * Utiliza trava (lock) em memória para evitar chamadas concorrentes em 401 simultâneos.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        clearAccessToken();
        return null;
      }

      const data = (await response.json()) as AuthTokensResponse;
      setAccessToken(data.access_token);
      return data.access_token;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
}

async function rawFetch(path: string, options: ApiFetchOptions = {}, tokenOverride?: string | null): Promise<Response> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { headers = {}, body, skipAuthRefresh, ...rest } = options;
  const token = tokenOverride !== undefined ? tokenOverride : accessToken;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !(body instanceof FormData) && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  return fetch(buildUrl(path), {
    ...rest,
    body,
    credentials: 'include',
    headers: requestHeaders,
  });
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  let response = await rawFetch(path, options);

  if (response.status === 401 && !options.skipAuthRefresh) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await rawFetch(path, options, newToken);
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export type FetchBuscaEtagResult =
  | { notModified: true; etag: string | null }
  | { notModified: false; data: Busca; etag: string | null };

/**
 * Busca o status atual da busca usando ETag / If-None-Match (304 Not Modified).
 */
export async function fetchBuscaComEtag(
  id: number | string,
  etag?: string | null,
): Promise<FetchBuscaEtagResult> {
  const headers: Record<string, string> = {};
  if (etag) {
    headers['If-None-Match'] = etag;
  }

  let response = await rawFetch(`/buscas/${id}`, {
    method: 'GET',
    headers,
  });

  if (response.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await rawFetch(`/buscas/${id}`, { method: 'GET', headers }, newToken);
    }
  }

  if (response.status === 304) {
    return {
      notModified: true,
      etag: response.headers.get('ETag') ?? etag ?? null,
    };
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const payload = (await response.json()) as DataResponse<Busca>;
  return {
    notModified: false,
    data: payload.data,
    etag: response.headers.get('ETag'),
  };
}
