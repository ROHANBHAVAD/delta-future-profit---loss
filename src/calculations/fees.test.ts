import { describe, expect, it } from "vitest";
import { calculateFees } from "./fees";
import type { Contract, MarketTicker } from "../types/contract";

const contract: Contract = {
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

const ticker: MarketTicker = {
  symbol: "BTCUSD",
  lastPrice: 100000,
  timestamp: Date.now(),
  markPrice: 100000,
  indexPrice: 100000,
  fundingRatePercent: 0.01
};

describe("calculateFees", () => {
  it("uses Delta maker/taker commission rates and adds 18% GST to both fills", () => {
    const result = calculateFees(
      {
        side: "long",
        entryPrice: 100000,
        exitPrice: 100000,
        quantity: 1000,
        entryExecution: "maker",
        exitExecution: "taker",
        fundingEvents: 0
      },
      contract,
      null
    );

    expect(result.available).toBe(true);
    if (!result.available) return;
    expect(result.breakdown.entryCommission).toBe(20);
    expect(result.breakdown.entryGst).toBeCloseTo(3.6);
    expect(result.breakdown.exitCommission).toBe(50);
    expect(result.breakdown.exitGst).toBe(9);
    expect(result.breakdown.totalCosts).toBeCloseTo(82.6);
  });

  it("estimates funding per event using the live index and current percent rate", () => {
    const input = {
      side: "long" as const,
      entryPrice: 100000,
      exitPrice: 100000,
      quantity: 1000,
      entryExecution: "maker" as const,
      exitExecution: "maker" as const,
      fundingEvents: 2
    };
    const result = calculateFees(input, contract, ticker);
    const shortResult = calculateFees({ ...input, side: "short" }, contract, ticker);

    expect(result.available).toBe(true);
    expect(shortResult.available).toBe(true);
    if (!result.available || !shortResult.available) return;
    expect(result.breakdown.fundingPayment).toBeCloseTo(20);
    expect(shortResult.breakdown.fundingPayment).toBeCloseTo(-20);
  });

  it("does not invent missing Delta rates or funding data", () => {
    const missingRate = calculateFees(
      {
        side: "long",
        entryPrice: 100,
        exitPrice: 110,
        quantity: 1,
        entryExecution: "maker",
        exitExecution: "taker",
        fundingEvents: 0
      },
      { ...contract, makerCommissionRate: null },
      null
    );
    const missingFunding = calculateFees(
      {
        side: "long",
        entryPrice: 100,
        exitPrice: 110,
        quantity: 1,
        entryExecution: "maker",
        exitExecution: "taker",
        fundingEvents: 1
      },
      contract,
      null
    );

    expect(missingRate.available).toBe(false);
    expect(missingFunding.available).toBe(false);
  });
});
