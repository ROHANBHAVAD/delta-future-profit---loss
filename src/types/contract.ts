export interface Contract {
  id: number;
  symbol: string;
  contractType: string;
  notionalType: string;
  contractMultiplier: string;
  underlying: string;
  quoteCurrency: string;
  settlementCurrency: string;
  makerCommissionRate: string | null;
  takerCommissionRate: string | null;
  initialMarginPercent: string | null;
  maintenanceMarginPercent: string | null;
  maxLeverageNotional: string | null;
  initialMarginScalingFactor: string | null;
  maintenanceMarginScalingFactor: string | null;
  defaultLeverage: string | null;
  leverageOptions: number[];
  fundingIntervalSeconds: number | null;
}

export interface MarketTicker {
  symbol: string;
  lastPrice: number;
  timestamp: number | null;
  markPrice: number | null;
  indexPrice: number | null;
  fundingRatePercent: number | null;
}

export type PositionSide = "long" | "short";
