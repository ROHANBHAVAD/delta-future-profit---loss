import type { Contract, MarketTicker } from "../types/contract";

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? `Market data request failed (${response.status}).`);
  }
  return payload;
}

export async function getContracts(signal?: AbortSignal): Promise<Contract[]> {
  const payload = await getJson<{ contracts: Contract[] }>("/api/products", signal);
  if (!Array.isArray(payload.contracts)) throw new Error("Contract data response was invalid.");
  return payload.contracts;
}

export async function getTicker(symbol: string, signal?: AbortSignal): Promise<MarketTicker> {
  return getJson<MarketTicker>(`/api/ticker/${encodeURIComponent(symbol)}`, signal);
}
