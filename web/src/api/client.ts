import type { Operation } from "@/db/schema";

const BASE_URL = import.meta.env.VITE_API_BASE ?? "/api";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export interface PushResponse {
  appliedOpIds: string[];
  serverTs: number;
}

export interface PullResponse {
  ops: Operation[];
  serverTs: number;
}

export const apiClient = {
  pushOps(ops: Operation[]): Promise<PushResponse> {
    return req<PushResponse>("/sync/push", {
      method: "POST",
      body: JSON.stringify({ ops }),
    });
  },
  pullOps(since: number): Promise<PullResponse> {
    return req<PullResponse>(`/sync/pull?since=${since}`);
  },
  transcribe(audio: Blob, langs: string[]): Promise<{ transcript: string; provider: string }> {
    const fd = new FormData();
    fd.append("audio", audio, "clip.webm");
    fd.append("langs", langs.join(","));
    return fetch(`${BASE_URL}/voice/transcribe`, { method: "POST", body: fd }).then((r) => {
      if (!r.ok) throw new Error(`transcribe ${r.status}`);
      return r.json();
    });
  },
};
