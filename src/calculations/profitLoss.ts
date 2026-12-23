import type { Contract, PositionSide } from "../types/contract";

export interface ProfitLossInput {
  side: PositionSide;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
}

export interface ProfitLossResult {
  grossProfitLoss: number;
  entryNotional: number;
  exitNotional: number;
}

export function calculateProfitLoss(input: ProfitLossInput, contract: Contract): ProfitLossResult {
  const multiplier = Number(contract.contractMultiplier);
  const values = [input.entryPrice, input.exitPrice, input.quantity, multiplier];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError("Entry price, exit price, quantity, and contract multiplier must be positive.");
  }
  if (contract.contractType !== "perpetual_futures" || contract.notionalType !== "vanilla") {
    throw new RangeError("This contract model is not supported.");
  }

  const priceMove = input.side === "long" ? input.exitPrice - input.entryPrice : input.entryPrice - input.exitPrice;
  const contractUnits = input.quantity * multiplier;
  return {
    grossProfitLoss: priceMove * contractUnits,
    entryNotional: input.entryPrice * contractUnits,
    exitNotional: input.exitPrice * contractUnits
  };
}
