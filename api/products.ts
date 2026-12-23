import { fetchDelta, setJsonHeaders } from "../server/delta.js";
import type { ApiRequest, ApiResponse } from "../server/http.js";

interface DeltaProduct {
  id: number;
  symbol: string;
  contract_type: string;
  state: string;
  trading_status?: string;
  notional_type?: string;
  contract_value?: string;
  maker_commission_rate?: string | null;
  taker_commission_rate?: string | null;
  initial_margin?: string | null;
  maintenance_margin?: string | null;
  max_leverage_notional?: string | null;
  initial_margin_scaling_factor?: string | null;
  maintenance_margin_scaling_factor?: string | null;
  default_leverage?: string | null;
  ui_config?: { leverage_slider_values?: number[] };
  product_specs?: { rate_exchange_interval?: number; expiry_interval?: number };
  underlying_asset?: { symbol?: string };
  quoting_asset?: { symbol?: string };
  settling_asset?: { symbol?: string };
}

interface ProductsResponse {
  success: boolean;
  result: DeltaProduct[];
}

export default async function handler(_request: ApiRequest, response: ApiResponse) {
  setJsonHeaders(response, "public, s-maxage=300, stale-while-revalidate=60");

  if (_request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  try {
    const upstream = await fetchDelta("/v2/products?page_size=3000");
    if (!upstream.ok) {
      return response.status(502).json({ error: "Delta Exchange could not provide contract data." });
    }

    const payload = (await upstream.json()) as ProductsResponse;
    if (!payload.success || !Array.isArray(payload.result)) {
      return response.status(502).json({ error: "Delta Exchange returned an invalid contract response." });
    }

    const contracts = payload.result
      .filter(
        (product) =>
          product.state === "live" &&
          product.trading_status === "operational" &&
          product.contract_type === "perpetual_futures" &&
          product.notional_type === "vanilla" &&
          product.quoting_asset?.symbol === "USD" &&
          product.settling_asset?.symbol === "USD" &&
          Number.isFinite(Number(product.contract_value)) &&
          Number(product.contract_value) > 0 &&
          typeof product.settling_asset?.symbol === "string"
      )
      .map((product) => ({
        id: product.id,
        symbol: product.symbol,
        contractType: product.contract_type,
        notionalType: product.notional_type,
        contractMultiplier: product.contract_value,
        underlying: product.underlying_asset?.symbol ?? "",
        quoteCurrency: product.quoting_asset?.symbol ?? "",
        settlementCurrency: product.settling_asset?.symbol ?? "",
        makerCommissionRate: product.maker_commission_rate ?? null,
        takerCommissionRate: product.taker_commission_rate ?? null,
        initialMarginPercent: product.initial_margin ?? null,
        maintenanceMarginPercent: product.maintenance_margin ?? null,
        maxLeverageNotional: product.max_leverage_notional ?? null,
        initialMarginScalingFactor: product.initial_margin_scaling_factor ?? null,
        maintenanceMarginScalingFactor: product.maintenance_margin_scaling_factor ?? null,
        defaultLeverage: product.default_leverage ?? null,
        leverageOptions: (product.ui_config?.leverage_slider_values ?? []).filter(
          (value) => Number.isFinite(value) && value >= 1
        ),
        fundingIntervalSeconds:
          product.product_specs?.rate_exchange_interval ??
          product.product_specs?.expiry_interval ??
          null
      }))
      .sort((left, right) => left.symbol.localeCompare(right.symbol));

    return response.status(200).json({ contracts });
  } catch {
    return response.status(502).json({ error: "Unable to reach Delta Exchange contract data." });
  }
}
