import { describe, expect, it } from "vitest";
import { calculateProfitLoss } from "./profitLoss";
import type { Contract } from "../types/contract";

const btcContract: Contract = {
  id: 27,
  symbol: "BTCUSD",
  contractType: "perpetual_futures",
  notionalType: "vanilla",
  contractMultiplier: "0.001",
  underlying: "BTC",
  quoteCurrency: "USD",
  settlementCurrency: "USD",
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
};

describe("calculateProfitLoss", () => {
  it("calculates long P&L and notionals using the product contract multiplier", () => {
    expect(calculateProfitLoss({ side: "long", entryPrice: 100, exitPrice: 110, quantity: 3 }, btcContract)).toEqual({
      grossProfitLoss: 0.03,
      entryNotional: 0.3,
      exitNotional: 0.33
    });
  });

  it("calculates short losses and supports a different contract multiplier", () => {
    const ethContract = { ...btcContract, contractMultiplier: "0.01" };
    expect(calculateProfitLoss({ side: "short", entryPrice: 100, exitPrice: 120, quantity: 2 }, ethContract).grossProfitLoss).toBe(-0.4);
  });

  it("rejects zero or invalid inputs and unsupported contract models", () => {
    expect(() => calculateProfitLoss({ side: "long", entryPrice: 0, exitPrice: 1, quantity: 1 }, btcContract)).toThrow(RangeError);
    expect(() => calculateProfitLoss({ side: "long", entryPrice: 1, exitPrice: 2, quantity: 1 }, { ...btcContract, notionalType: "inverse" })).toThrow(RangeError);
  });
});
