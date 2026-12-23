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
  settlementCurrency: "USD"
};

describe("calculateProfitLoss", () => {
  it("calculates long P&L and notionals using the product contract multiplier", () => {
    expect(calculateProfitLoss({ side: "long", entryPrice: 100, exitPrice: 110, quantity: 3 }, btcContract)).toEqual({
      grossProfitLoss: 0.03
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
