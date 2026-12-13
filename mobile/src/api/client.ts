import Constants from 'expo-constants';

import type { DateNames, DayDetail, DayList } from './types';

const DEFAULT_PORT = 8000;
const TIMEOUT_MS = 10_000;

/**
 * Point the app at the API without hardcoding an IP.
 *
 * When running through Expo Go or a development build, `hostUri` is the address
 * the bundler was reached at, so its host is also the machine running the API.
 * `EXPO_PUBLIC_API_URL` overrides everything (useful for a deployed backend).
 */
function resolveBaseUrl(): string {
  const override = process.env.EXPO_PUBLIC_API_URL;
  if (override) {
    return override.replace(/\/+$/, '');
  }

  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.hostUri;
  const host = hostUri?.split(':')[0];
  return host ? `http://${host}:${DEFAULT_PORT}` : `http://localhost:${DEFAULT_PORT}`;
}

export const API_BASE_URL = resolveBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(`El servidor respondió ${response.status}`, response.status);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('La petición tardó demasiado');
    }
    throw new ApiError('No se pudo conectar con el servidor');
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  daysByDate: (month: number, day: number) =>
    request<DayList>(`/api/days/by-date/${month}/${day}`),
  daysByMonth: (month: number) => request<DayList>(`/api/days?month=${month}&limit=500`),
  search: (query: string) =>
    request<DayList>(`/api/days/search?q=${encodeURIComponent(query)}`),
  day: (id: number) => request<DayDetail>(`/api/days/${id}`),
  /** Names per date, for planning a notification horizon in one request. */
  namesByDates: async (dateKeys: string[]) => {
    const data = await request<DateNames>(
      `/api/days/names?dates=${encodeURIComponent(dateKeys.join(','))}`
    );
    return data.items;
  },
};
