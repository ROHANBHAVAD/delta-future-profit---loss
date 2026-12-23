import type { ApiResponse } from "./http";

export const DELTA_API = "https://api.india.delta.exchange";

export async function fetchDelta(path: string): Promise<Response> {
  return fetch(`${DELTA_API}${path}`, {
    headers: { Accept: "application/json", "User-Agent": "DeltaSimpleCalculator/1.0" },
    signal: AbortSignal.timeout(12_000)
  });
}

export function setJsonHeaders(response: ApiResponse, cacheControl: string): void {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", cacheControl);
}
