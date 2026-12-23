import { describe, expect, it } from "vitest";
import { calculateLiquidation } from "./liquidation";
import type { Contract } from "../types/contract";

const contract: Contract = {
  id: 27,
  symbol: "BTCUSD",
  contractType: "perpetual_futures",
  notionalType: "vanilla",
  contractMultiplier: "0.001",
  underlying: "BTC",
  quoteCurrency: "USD",
  settlementCurrency: "USD"
};

describe("calculateLiquidation", () => {
  it("refuses to present a liquidation price without risk-tier and allocated-margin data", () => {
    const result = calculateLiquidation(contract);
    expect(result.available).toBe(false);
    expect(result.reason).toContain("risk tier");
  });
});
