import { fetchDelta, setJsonHeaders } from "../../server/delta.js";
import type { ApiRequest, ApiResponse } from "../../server/http.js";

interface DeltaTicker {
  symbol: string;
  close?: number | string;
  timestamp?: number;
  mark_price?: number | string;
  spot_price?: number | string;
  funding_rate?: number | string;
}

interface TickerResponse {
  success: boolean;
  result: DeltaTicker;
}

function isPositiveNumber(value: unknown): boolean {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

function positiveNumberOrNull(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function finiteNumberOrNull(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isFreshTimestamp(timestamp: unknown): timestamp is number {
  const value = Number(timestamp);
  if (!Number.isFinite(value) || value <= 0) return false;

  const timestampMs = value > 100_000_000_000_000
    ? value / 1000
    : value > 1_000_000_000_000
      ? value
      : value * 1000;
  const ageMs = Date.now() - timestampMs;
  return ageMs <= 60_000 && ageMs >= -30_000;
}

export default async function handler(request: ApiRequest, response: ApiResponse) {
  setJsonHeaders(response, "no-store");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const symbol = request.query.symbol;
  if (typeof symbol !== "string" || !/^[A-Z0-9-]{1,40}$/.test(symbol)) {
    return response.status(400).json({ error: "A valid contract symbol is required." });
  }

  try {
    const upstream = await fetchDelta(`/v2/tickers/${encodeURIComponent(symbol)}`);
    if (upstream.status === 404) {
      return response.status(404).json({ error: "Contract ticker was not found." });
    }
    if (!upstream.ok) {
      return response.status(502).json({ error: "Delta Exchange could not provide live prices." });
    }

    const payload = (await upstream.json()) as TickerResponse;
    if (
      !payload.success ||
      payload.result?.symbol !== symbol ||
      !isPositiveNumber(payload.result.close)
    ) {
      return response.status(502).json({ error: "Delta Exchange returned incomplete price data." });
    }
    if (!isFreshTimestamp(payload.result.timestamp)) {
      return response.status(502).json({ error: "Delta Exchange returned stale price data." });
    }

    return response.status(200).json({
      symbol,
      lastPrice: Number(payload.result.close),
      timestamp: payload.result.timestamp,
      markPrice: positiveNumberOrNull(payload.result.mark_price),
      indexPrice: positiveNumberOrNull(payload.result.spot_price),
      fundingRatePercent: finiteNumberOrNull(payload.result.funding_rate)
    });
  } catch {
    return response.status(502).json({ error: "Unable to reach Delta Exchange live prices." });
  }
}
