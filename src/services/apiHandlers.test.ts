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

  it("returns Delta fee, margin, leverage, and funding specifications for contracts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({
          success: true,
          result: [{
            id: 27,
            symbol: "BTCUSD",
            contract_type: "perpetual_futures",
            state: "live",
            trading_status: "operational",
            notional_type: "vanilla",
            contract_value: "0.001",
            maker_commission_rate: "0.0002",
            taker_commission_rate: "0.0005",
            initial_margin: "0.5",
            maintenance_margin: "0.25",
            max_leverage_notional: "100000",
            initial_margin_scaling_factor: "0.0000025",
            maintenance_margin_scaling_factor: "0.00000125",
            default_leverage: "200",
            ui_config: { leverage_slider_values: [1, 10, 25, 50, 100, 150, 200] },
            product_specs: { rate_exchange_interval: 28800 },
            underlying_asset: { symbol: "BTC" },
            quoting_asset: { symbol: "USD" },
            settling_asset: { symbol: "USD" }
          }]
        }), { status: 200 })
      )
    );
    const { response, result } = createResponse();

    await productsHandler({ method: "GET", query: {} }, response);

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      contracts: [{
        symbol: "BTCUSD",
        makerCommissionRate: "0.0002",
        takerCommissionRate: "0.0005",
        initialMarginPercent: "0.5",
        maintenanceMarginPercent: "0.25",
        maxLeverageNotional: "100000",
        initialMarginScalingFactor: "0.0000025",
        maintenanceMarginScalingFactor: "0.00000125",
        defaultLeverage: "200",
        leverageOptions: [1, 10, 25, 50, 100, 150, 200],
        fundingIntervalSeconds: 28800
      }]
    });
  });

  it("returns a fresh ticker with mark/index/funding data and rejects stale prices", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({
            success: true,
            result: {
              symbol: "BTCUSD",
              close: "65000.5",
              timestamp: Date.now() * 1000,
              mark_price: "65001",
              spot_price: "64999",
              funding_rate: "0.005"
            }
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
    expect(freshResponse.result.body).toMatchObject({
      symbol: "BTCUSD",
      lastPrice: 65000.5,
      markPrice: 65001,
      indexPrice: 64999,
      fundingRatePercent: 0.005
    });
    expect(staleResponse.result.status).toBe(502);
    expect(staleResponse.result.body).toEqual({ error: "Delta Exchange returned stale price data." });
  });
});
