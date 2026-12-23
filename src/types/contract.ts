export interface Contract {
  id: number;
  symbol: string;
  contractType: string;
  notionalType: string;
  contractMultiplier: string;
  underlying: string;
  quoteCurrency: string;
  settlementCurrency: string;
}

export interface MarketTicker {
  symbol: string;
  lastPrice: number;
  timestamp: number | null;
}

export type PositionSide = "long" | "short";
