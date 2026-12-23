import { describe, expect, it } from "vitest";
import { calculateLiquidation } from "./liquidation";
import type { Contract } from "../types/contract";

const btcContract: Contract = {
  id: 27,
  symbol: "BTCUSD",
  contractType: "perpetual_futures",
  notionalType: "vanilla",
  contractMultiplier: "0.0001",
  underlying: "BTC",
  quoteCurrency: "USD",
  settlementCurrency: "USD",
  makerCommissionRate: "0.0002",
  takerCommissionRate: "0.0005",
  initialMarginPercent: "1",
  maintenanceMarginPercent: "0.5",
  maxLeverageNotional: "50000",
  initialMarginScalingFactor: "0",
  maintenanceMarginScalingFactor: "0",
  defaultLeverage: "100",
  leverageOptions: [1, 10, 25, 50, 100],
  fundingIntervalSeconds: 28800
};

function getLiquidationPrice(side: "long" | "short", additionalMargin = 0) {
  return calculateLiquidation(btcContract, {
    side,
    entryPrice: 10000,
    quantity: 20000,
    leverage: 100,
    additionalMargin,
    markPrice: 10000
  });
}

describe("calculateLiquidation", () => {
  it("matches Delta's isolated-margin example for a below-threshold long", () => {
    const result = getLiquidationPrice("long");

    expect(result.available).toBe(true);
    if (!result.available) return;
    expect(result.liquidationPrice).toBeCloseTo(9949.75, 2);
    expect(result.markPrice).toBe(10000);
    expect(result.distanceToLiquidation).toBeCloseTo(50.25, 2);
  });

  it("estimates both directions and lowers a long liquidation price with extra margin", () => {
    const short = getLiquidationPrice("short");
    const withExtraMargin = getLiquidationPrice("long", 100);
    const standardLong = getLiquidationPrice("long");

    expect(short.available).toBe(true);
    expect(withExtraMargin.available).toBe(true);
    expect(standardLong.available).toBe(true);
    if (!short.available || !withExtraMargin.available || !standardLong.available) return;
    expect(short.liquidationPrice).toBeGreaterThan(10000);
    expect(withExtraMargin.liquidationPrice).toBeLessThan(standardLong.liquidationPrice);
  });

  it("uses the contract's position-size maintenance-margin scaling", () => {
    const scaledContract = {
      ...btcContract,
      contractMultiplier: "1",
      initialMarginPercent: "1",
      maintenanceMarginPercent: "0.5",
      maxLeverageNotional: "10000",
      initialMarginScalingFactor: "0.0001",
      maintenanceMarginScalingFactor: "0.00005",
      defaultLeverage: "50"
    };
    const result = calculateLiquidation(scaledContract, {
      side: "long",
      entryPrice: 1000,
      quantity: 20,
      leverage: 50,
      additionalMargin: 0,
      markPrice: 1000
    });

    expect(result.available).toBe(true);
    if (!result.available) return;
    expect(result.maintenanceMarginAtLiquidation).toBeGreaterThan(
      result.liquidationPrice * 20 * 0.005
    );
  });

  it("reports unavailable when Delta margin data is missing or leverage is beyond the product limit", () => {
    const missingSpecs = calculateLiquidation(
      { ...btcContract, maxLeverageNotional: null },
      {
        side: "long",
        entryPrice: 10000,
        quantity: 20000,
        leverage: 10,
        additionalMargin: 0,
        markPrice: 10000
      }
    );
    const excessiveLeverage = calculateLiquidation(btcContract, {
      side: "long",
      entryPrice: 10000,
      quantity: 20000,
      leverage: 101,
      additionalMargin: 0,
      markPrice: 10000
    });

    expect(missingSpecs.available).toBe(false);
    expect(excessiveLeverage.available).toBe(false);
  });
});
