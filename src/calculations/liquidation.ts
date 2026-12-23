import type { Contract, PositionSide } from "../types/contract";

export interface LiquidationInput {
  side: PositionSide;
  entryPrice: number;
  quantity: number;
  leverage: number;
  additionalMargin: number;
  markPrice: number | null;
}

export type LiquidationEstimate =
  | {
      available: true;
      liquidationPrice: number;
      markPrice: number | null;
      distanceToLiquidation: number | null;
      distancePercent: number | null;
      initialMargin: number;
      maintenanceMarginAtLiquidation: number;
    }
  | { available: false; reason: string };

function getPositiveNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getNonNegativeNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function unavailable(reason: string): LiquidationEstimate {
  return { available: false, reason };
}

export function calculateLiquidation(
  contract: Contract | null,
  input: LiquidationInput
): LiquidationEstimate {
  if (!contract) return unavailable("Select a contract to estimate liquidation.");
  if (contract.contractType !== "perpetual_futures" || contract.notionalType !== "vanilla") {
    return unavailable("Delta liquidation estimates are only supported for linear perpetual contracts.");
  }
  if (
    !Number.isFinite(input.entryPrice) ||
    input.entryPrice <= 0 ||
    !Number.isFinite(input.quantity) ||
    input.quantity <= 0 ||
    !Number.isFinite(input.leverage) ||
    input.leverage < 1 ||
    !Number.isFinite(input.additionalMargin) ||
    input.additionalMargin < 0
  ) {
    return unavailable("Enter a valid entry price, quantity, leverage, and additional margin.");
  }

  const multiplier = getPositiveNumber(contract.contractMultiplier);
  const initialMinimum = getPositiveNumber(contract.initialMarginPercent);
  const maintenanceMinimum = getNonNegativeNumber(contract.maintenanceMarginPercent);
  const threshold = getPositiveNumber(contract.maxLeverageNotional);
  const initialSlope = getNonNegativeNumber(contract.initialMarginScalingFactor);
  const maintenanceSlope = getNonNegativeNumber(contract.maintenanceMarginScalingFactor);
  const defaultLeverage = getPositiveNumber(contract.defaultLeverage);
  if (
    multiplier === null ||
    initialMinimum === null ||
    maintenanceMinimum === null ||
    threshold === null ||
    initialSlope === null ||
    maintenanceSlope === null ||
    defaultLeverage === null
  ) {
    return unavailable("Delta's public contract specifications do not contain the margin inputs required for this estimate.");
  }
  if (input.leverage > defaultLeverage) {
    return unavailable(`The selected leverage exceeds Delta's published ${defaultLeverage}x contract maximum.`);
  }

  const contractUnits = input.quantity * multiplier;
  const entryNotional = input.entryPrice * contractUnits;
  const marginPercent = (minimum: number, slope: number, notional: number) =>
    minimum + slope * Math.max(0, notional - threshold);
  const initialRatePercent = marginPercent(initialMinimum, initialSlope, entryNotional);
  const maintenanceRateAtEntry = marginPercent(maintenanceMinimum, maintenanceSlope, entryNotional);
  if (
    !Number.isFinite(initialRatePercent) ||
    !Number.isFinite(maintenanceRateAtEntry) ||
    initialRatePercent >= 100 ||
    maintenanceRateAtEntry < 0 ||
    maintenanceRateAtEntry >= 100
  ) {
    return unavailable("The selected position is outside the supported Delta margin specification range.");
  }

  const maximumLeverageAtSize = 100 / initialRatePercent;
  if (input.leverage > maximumLeverageAtSize + 1e-8) {
    return unavailable(
      `Delta's position-size initial margin limits this position to about ${maximumLeverageAtSize.toFixed(2)}x leverage.`
    );
  }

  const appliedInitialRatePercent = Math.max(100 / input.leverage, initialRatePercent);
  const initialMargin = (entryNotional * appliedInitialRatePercent) / 100 + input.additionalMargin;

  const equityAfterUnrealizedPnl = (price: number) => {
    const unrealizedPnl =
      input.side === "long"
        ? (price - input.entryPrice) * contractUnits
        : (input.entryPrice - price) * contractUnits;
    return initialMargin + unrealizedPnl;
  };
  const maintenanceMarginAt = (price: number) => {
    const notional = price * contractUnits;
    return (notional * marginPercent(maintenanceMinimum, maintenanceSlope, notional)) / 100;
  };
  const marginBufferAt = (price: number) =>
    equityAfterUnrealizedPnl(price) - maintenanceMarginAt(price);

  let low: number;
  let high: number;
  if (input.side === "long") {
    low = 0;
    high = input.entryPrice;
    if (marginBufferAt(low) >= 0 || marginBufferAt(high) <= 0) {
      return unavailable("A positive long liquidation price cannot be derived from these margin inputs.");
    }
  } else {
    low = input.entryPrice;
    high = input.entryPrice * 2;
    if (marginBufferAt(low) <= 0) {
      return unavailable("The selected margin is already at or below Delta's maintenance requirement.");
    }
    let attempts = 0;
    while (marginBufferAt(high) > 0 && attempts < 100) {
      high *= 2;
      attempts += 1;
    }
    if (!Number.isFinite(high) || marginBufferAt(high) > 0) {
      return unavailable("A finite short liquidation price cannot be derived from these margin inputs.");
    }
  }

  let lowBuffer = marginBufferAt(low);
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const middle = (low + high) / 2;
    const middleBuffer = marginBufferAt(middle);
    if (Math.sign(middleBuffer) === Math.sign(lowBuffer)) {
      low = middle;
      lowBuffer = middleBuffer;
    } else {
      high = middle;
    }
  }

  const liquidationPrice = (low + high) / 2;
  const markPrice =
    input.markPrice !== null && Number.isFinite(input.markPrice) && input.markPrice > 0
      ? input.markPrice
      : null;
  const distanceToLiquidation =
    markPrice === null
      ? null
      : input.side === "long"
        ? markPrice - liquidationPrice
        : liquidationPrice - markPrice;

  return {
    available: true,
    liquidationPrice,
    markPrice,
    distanceToLiquidation,
    distancePercent:
      markPrice === null || distanceToLiquidation === null
        ? null
        : (distanceToLiquidation / markPrice) * 100,
    initialMargin,
    maintenanceMarginAtLiquidation: maintenanceMarginAt(liquidationPrice)
  };
}
