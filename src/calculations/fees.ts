import type { Contract, MarketTicker, PositionSide } from "../types/contract";

export type ExecutionType = "maker" | "taker";

export interface FeeCalculationInput {
  side: PositionSide;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  entryExecution: ExecutionType;
  exitExecution: ExecutionType;
  fundingEvents: number;
}

export interface FeeBreakdown {
  entryExecution: ExecutionType;
  exitExecution: ExecutionType;
  entryRatePercent: number;
  exitRatePercent: number;
  entryCommission: number;
  entryGst: number;
  exitCommission: number;
  exitGst: number;
  fundingPayment: number;
  fundingRatePercent: number | null;
  fundingEvents: number;
  totalCosts: number;
}

export type FeeCalculation =
  | { available: true; breakdown: FeeBreakdown }
  | { available: false; reason: string };

const GST_RATE = 0.18;

function getRate(contract: Contract, execution: ExecutionType): number | null {
  const rawRate = execution === "maker" ? contract.makerCommissionRate : contract.takerCommissionRate;
  if (rawRate === null) return null;
  const rate = Number(rawRate);
  return Number.isFinite(rate) && rate >= 0 ? rate : null;
}

export function calculateFees(
  input: FeeCalculationInput,
  contract: Contract,
  ticker: MarketTicker | null
): FeeCalculation {
  const multiplier = Number(contract.contractMultiplier);
  const values = [input.entryPrice, input.exitPrice, input.quantity, multiplier];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    return { available: false, reason: "Enter valid positive prices and quantity to estimate fees." };
  }
  if (!Number.isInteger(input.fundingEvents) || input.fundingEvents < 0) {
    return { available: false, reason: "Funding events must be a non-negative whole number." };
  }

  const entryRate = getRate(contract, input.entryExecution);
  const exitRate = getRate(contract, input.exitExecution);
  if (entryRate === null || exitRate === null) {
    return { available: false, reason: "Delta fee rates are unavailable for this contract." };
  }

  let fundingPayment = 0;
  let fundingRatePercent: number | null = null;
  if (input.fundingEvents > 0) {
    if (
      !ticker ||
      ticker.symbol !== contract.symbol ||
      ticker.indexPrice === null ||
      ticker.fundingRatePercent === null ||
      !Number.isFinite(ticker.indexPrice) ||
      !Number.isFinite(ticker.fundingRatePercent)
    ) {
      return { available: false, reason: "Live index price and funding rate are required for a funding estimate." };
    }

    fundingRatePercent = ticker.fundingRatePercent;
    const positionValue = input.quantity * multiplier * ticker.indexPrice;
    const direction = input.side === "long" ? 1 : -1;
    fundingPayment =
      positionValue * (ticker.fundingRatePercent / 100) * input.fundingEvents * direction;
  }

  const entryNotional = input.entryPrice * input.quantity * multiplier;
  const exitNotional = input.exitPrice * input.quantity * multiplier;
  const entryCommission = entryNotional * entryRate;
  const exitCommission = exitNotional * exitRate;
  const entryGst = entryCommission * GST_RATE;
  const exitGst = exitCommission * GST_RATE;

  return {
    available: true,
    breakdown: {
      entryCommission,
      entryExecution: input.entryExecution,
      exitExecution: input.exitExecution,
      entryRatePercent: entryRate * 100,
      exitRatePercent: exitRate * 100,
      entryGst,
      exitCommission,
      exitGst,
      fundingPayment,
      fundingRatePercent,
      fundingEvents: input.fundingEvents,
      totalCosts: entryCommission + entryGst + exitCommission + exitGst + fundingPayment
    }
  };
}
