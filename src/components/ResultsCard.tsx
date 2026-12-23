import { AlertTriangle, ArrowDown, ArrowUp } from "lucide-react";
import type { LiquidationEstimate } from "../calculations/liquidation";
import type { ProfitLossResult } from "../calculations/profitLoss";
import { formatMoney } from "../utils/formatting";

interface ResultsCardProps {
  result: ProfitLossResult | null;
  liquidation: LiquidationEstimate;
}

export function ResultsCard({ result, liquidation }: ResultsCardProps) {
  const value = result?.grossProfitLoss ?? null;
  const profitable = value !== null && value >= 0;

  return (
    <section className="results-card" aria-live="polite">
      <p className="eyebrow">YOUR RESULT</p>
      <div className="pnl-summary">
        <div>
          <h2>{value === null ? "Profit / loss" : profitable ? "Profit" : "Loss"}</h2>
          <p className={`net-value ${value === null ? "net-empty" : profitable ? "profit-text" : "loss-text"}`}>
            {value === null ? "—" : formatMoney(value)}
          </p>
        </div>
        {value !== null && (
          <span className={`result-indicator ${profitable ? "result-positive" : "result-negative"}`}>
            {profitable ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
          </span>
        )}
      </div>
      <p className="result-subtitle">
        {value === null ? "Enter an entry price, exit price, and quantity." : "Gross estimate in USD, before fees and funding."}
      </p>

      <div className="liquidation-box">
        <div className="liquidation-title">
          <AlertTriangle size={16} />
          <span>Liquidation price</span>
        </div>
        <strong className="unavailable-label">Unavailable</strong>
        <p>{liquidation.reason}</p>
      </div>
    </section>
  );
}
