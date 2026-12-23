import { AlertTriangle, ArrowDown, ArrowUp } from "lucide-react";
import type { FeeCalculation } from "../calculations/fees";
import type { LiquidationEstimate } from "../calculations/liquidation";
import type { ProfitLossResult } from "../calculations/profitLoss";
import { formatMoney } from "../utils/formatting";

interface ResultsCardProps {
  result: ProfitLossResult | null;
  fees: FeeCalculation | null;
  liquidation: LiquidationEstimate;
}

function ResultLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="result-line">
      <span>{label}</span>
      <strong>{formatMoney(value)}</strong>
    </div>
  );
}

export function ResultsCard({ result, fees, liquidation }: ResultsCardProps) {
  const feeBreakdown = fees?.available ? fees.breakdown : null;
  const netProfitLoss =
    result && feeBreakdown ? result.grossProfitLoss - feeBreakdown.totalCosts : null;
  const profitable = netProfitLoss !== null && netProfitLoss >= 0;
  const distance = liquidation.available ? liquidation.distanceToLiquidation : null;
  const distancePercent = liquidation.available ? liquidation.distancePercent : null;

  return (
    <section className="results-card" aria-live="polite">
      <p className="eyebrow">YOUR RESULT</p>
      <div className="pnl-summary">
        <div>
          <h2>{netProfitLoss === null ? "Net profit / loss" : profitable ? "Net profit" : "Net loss"}</h2>
          <p className={`net-value ${netProfitLoss === null ? "net-empty" : profitable ? "profit-text" : "loss-text"}`}>
            {formatMoney(netProfitLoss)}
          </p>
        </div>
        {netProfitLoss !== null && (
          <span className={`result-indicator ${profitable ? "result-positive" : "result-negative"}`}>
            {profitable ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
          </span>
        )}
      </div>
      <p className="result-subtitle">
        {result
          ? "Net estimate after Delta trading fees, GST, and the selected funding events."
          : "Enter an entry price, exit price, and quantity."}
      </p>

      {result && (
        <div className="result-breakdown">
          <ResultLine label="Gross P&L" value={result.grossProfitLoss} />
          <ResultLine label="Entry notional" value={result.entryNotional} />
          <ResultLine label="Exit notional" value={result.exitNotional} />
          {feeBreakdown ? (
            <>
              <ResultLine
                label={`Entry ${feeBreakdown.entryExecution} fee (${feeBreakdown.entryRatePercent.toFixed(3)}%)`}
                value={feeBreakdown.entryCommission}
              />
              <ResultLine label="Entry GST (18%)" value={feeBreakdown.entryGst} />
              <ResultLine
                label={`Exit ${feeBreakdown.exitExecution} fee (${feeBreakdown.exitRatePercent.toFixed(3)}%)`}
                value={feeBreakdown.exitCommission}
              />
              <ResultLine label="Exit GST (18%)" value={feeBreakdown.exitGst} />
              <ResultLine
                label={`Funding estimate (${feeBreakdown.fundingEvents} events${feeBreakdown.fundingRatePercent === null ? "" : ` at ${feeBreakdown.fundingRatePercent.toFixed(4)}%`}; + charge / − credit)`}
                value={feeBreakdown.fundingPayment}
              />
              <ResultLine label="Total fees and funding" value={feeBreakdown.totalCosts} />
            </>
          ) : fees && !fees.available ? (
            <p className="calculation-warning" role="status">{fees.reason}</p>
          ) : null}
        </div>
      )}

      <div className="liquidation-box">
        <div className="liquidation-title">
          <AlertTriangle size={16} />
          <span>Delta isolated liquidation estimate</span>
        </div>
        {liquidation.available ? (
          <>
            <div className="liquidation-values">
              <div>
                <span>Estimated liquidation price</span>
                <strong>{formatMoney(liquidation.liquidationPrice)}</strong>
              </div>
              <div>
                <span>Current mark price</span>
                <strong>{formatMoney(liquidation.markPrice)}</strong>
              </div>
            </div>
            <p>
              Distance to liquidation:{" "}
              {distance === null
                ? "unavailable without a live mark price."
                : distance <= 0
                  ? `mark price is at or beyond this estimate (${formatMoney(Math.abs(distance))}).`
                  : `${formatMoney(distance)} (${distancePercent?.toFixed(2)}% from mark).`}
            </p>
            <p>
              Estimated initial margin: {formatMoney(liquidation.initialMargin)}. Uses Delta
              contract margin tiers and the selected leverage; assumes isolated margin and no
              account-specific margin changes. Fees and funding already applied to an open
              position can change the actual liquidation price.
            </p>
          </>
        ) : (
          <>
            <strong className="unavailable-label">Unavailable</strong>
            <p>{liquidation.reason}</p>
          </>
        )}
      </div>
    </section>
  );
}
