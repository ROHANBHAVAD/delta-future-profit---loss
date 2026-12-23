import { useEffect, useState } from "react";
import { getTicker } from "../services/deltaApi";
import type { MarketTicker } from "../types/contract";

interface MarketPriceState {
  ticker: MarketTicker | null;
  loading: boolean;
  connected: boolean;
  error: string | null;
}

export function useMarketPrice(symbol: string | null): MarketPriceState {
  const [state, setState] = useState<MarketPriceState>({
    ticker: null,
    loading: Boolean(symbol),
    connected: false,
    error: null
  });

  useEffect(() => {
    if (!symbol) {
      setState({ ticker: null, loading: false, connected: false, error: null });
      return;
    }

    let active = true;
    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const ticker = await getTicker(symbol, controller.signal);
        if (active) setState({ ticker, loading: false, connected: true, error: null });
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
        setState((previous) => ({
          ticker: previous.ticker?.symbol === symbol ? previous.ticker : null,
          loading: false,
          connected: false,
          error: error instanceof Error ? error.message : "Live market data is unavailable."
        }));
      }
    };

    void refresh();
    const interval = window.setInterval(() => void refresh(), 4000);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
    };
  }, [symbol]);

  return state;
}
