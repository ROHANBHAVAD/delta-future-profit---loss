import type { Contract } from "../types/contract";

export interface LiquidationEstimate {
  available: false;
  reason: string;
}

export function calculateLiquidation(_contract: Contract | null): LiquidationEstimate {
  return {
    available: false,
    reason:
      "Delta's public data does not include the contract's complete position-size risk tiers or your actual allocated margin. Its official rules require those values, so a reliable liquidation price cannot be calculated from these inputs."
  };
}
