import type { Run } from "../../shared/rules";

export interface Session {
  token: string;
  nickname: string;
}

export interface Progress {
  unlocked: number;
  best: Record<string, number>;
}

export interface LeaderboardEntry {
  nickname: string;
  score: number;
  timeMs: number;
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const request = async <T>(path: string, { token, body }: { token?: string; body?: unknown } = {}): Promise<T> => {
  const response = await fetch(`/api${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    // Long enough to survive a Render free-tier cold start.
    signal: AbortSignal.timeout(75_000),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(response.status, (data as { error?: string } | null)?.error ?? "Request failed");
  }
  return data as T;
};

export const api = {
  register: (username: string, password: string) => request<Session>("/auth/register", { body: { username, password } }),
  login: (username: string, password: string) => request<Session>("/auth/login", { body: { username, password } }),
  progress: (token: string) => request<Progress>("/progress", { token }),
  submitRun: (token: string, run: Run) => request<{ score: number }>("/runs", { token, body: run }),
  leaderboard: (level: number) => request<{ entries: LeaderboardEntry[] }>(`/leaderboard/${level}`),
};
