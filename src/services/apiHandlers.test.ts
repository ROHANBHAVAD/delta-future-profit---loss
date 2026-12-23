import { afterEach, describe, expect, it, vi } from "vitest";
import productsHandler from "../../api/products";
import tickerHandler from "../../api/ticker/[symbol]";
import type { ApiRequest, ApiResponse } from "../../server/http";

function createResponse() {
  const result: { status: number; headers: Record<string, string>; body: unknown } = {
    status: 0,
    headers: {},
    body: null
  };
  const response: ApiResponse = {
    setHeader(name, value) {
      result.headers[name] = value;
    },
    status(code) {
      result.status = code;
      return response;
    },
    json(body) {
      result.body = body;
      return response;
    }
  };
  return { response, result };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public market-data serverless routes", () => {
  it("rejects malformed ticker symbols without calling Delta", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { response, result } = createResponse();

    await tickerHandler({ method: "GET", query: { symbol: "../account" } } satisfies ApiRequest, response);

    expect(result.status).toBe(400);
    expect(result.body).toEqual({ error: "A valid contract symbol is required." });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("surfaces upstream market-data failures as explicit proxy errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    const tickerResponse = createResponse();
    const productsResponse = createResponse();

    await tickerHandler({ method: "GET", query: { symbol: "BTCUSD" } } satisfies ApiRequest, tickerResponse.response);
    await productsHandler({ method: "GET", query: {} } satisfies ApiRequest, productsResponse.response);

    expect(tickerResponse.result.status).toBe(502);
    expect(tickerResponse.result.body).toEqual({ error: "Delta Exchange could not provide live prices." });
    expect(productsResponse.result.status).toBe(502);
    expect(productsResponse.result.body).toEqual({ error: "Delta Exchange could not provide contract data." });
  });

  it("returns a fresh Delta last price and rejects stale ticker data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({
            success: true,
            result: { symbol: "BTCUSD", close: "65000.5", timestamp: Date.now() * 1000 }
          }), { status: 200 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({
            success: true,
            result: { symbol: "BTCUSD", close: "65000.5", timestamp: Date.now() - 120_000 }
          }), { status: 200 })
        )
    );
    const freshResponse = createResponse();
    const staleResponse = createResponse();

    await tickerHandler({ method: "GET", query: { symbol: "BTCUSD" } } satisfies ApiRequest, freshResponse.response);
    await tickerHandler({ method: "GET", query: { symbol: "BTCUSD" } } satisfies ApiRequest, staleResponse.response);

    expect(freshResponse.result.status).toBe(200);
    expect(freshResponse.result.body).toMatchObject({ symbol: "BTCUSD", lastPrice: 65000.5 });
    expect(staleResponse.result.status).toBe(502);
    expect(staleResponse.result.body).toEqual({ error: "Delta Exchange returned stale price data." });
  });
});
