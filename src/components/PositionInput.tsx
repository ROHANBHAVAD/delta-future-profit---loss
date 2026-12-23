import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { ExecutionType } from "../calculations/fees";
import type { Contract, PositionSide } from "../types/contract";

export interface PositionFields {
  side: PositionSide;
  entryPrice: string;
  exitPrice: string;
  quantity: string;
  leverage: string;
  additionalMargin: string;
  entryExecution: ExecutionType;
  exitExecution: ExecutionType;
  fundingEvents: string;
}

interface PositionInputProps {
  value: PositionFields;
  contract: Contract | null;
  onChange: (value: PositionFields) => void;
  entryManuallyEdited: boolean;
  onEntryEdit: () => void;
  priceStatus: "live" | "connecting" | "disconnected";
}

function PriceField({
  id,
  label,
  value,
  onChange,
  status
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  status?: "live" | "connecting" | "disconnected";
}) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
        {status && (
          <span className={`live-tag ${status === "live" ? "" : "feed-not-live"}`}>
            {status === "live" && <span className="status-dot" />}
            {status === "live" ? "LIVE FEED" : status === "connecting" ? "LOADING" : "OFFLINE"}
          </span>
        )}
      </label>
      <div className="input-suffix-wrap">
        <span className="input-prefix">$</span>
        <input
          id={id}
          className="input-control input-with-prefix"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="input-suffix">USD</span>
      </div>
    </div>
  );
}

function feeRateLabel(contract: Contract | null, execution: ExecutionType): string {
  const rawRate =
    execution === "maker" ? contract?.makerCommissionRate : contract?.takerCommissionRate;
  if (rawRate === null || rawRate === undefined) return "Rate unavailable";
  const rate = Number(rawRate);
  return Number.isFinite(rate) ? `Delta API rate: ${(rate * 100).toFixed(3)}% + GST` : "Rate unavailable";
}

function getLeverageOptions(contract: Contract | null, selected: string): number[] {
  const maximum = Number(contract?.defaultLeverage);
  if (!Number.isFinite(maximum) || maximum < 1) return [];
  const configured = contract?.leverageOptions.filter(
    (value) => Number.isFinite(value) && value >= 1 && value <= maximum
  ) ?? [];
  const options = configured.length ? configured : [1, 2, 3, 5, 10, 25, 50, 100, 150, 200];
  if (!options.includes(maximum)) options.push(maximum);
  const selectedValue = Number(selected);
  if (Number.isFinite(selectedValue) && selectedValue >= 1 && selectedValue <= maximum) {
    options.push(selectedValue);
  }
  return [...new Set(options)].sort((left, right) => left - right);
}

export function PositionInput({
  value,
  contract,
  onChange,
  entryManuallyEdited,
  onEntryEdit,
  priceStatus
}: PositionInputProps) {
  const set = <K extends keyof PositionFields>(key: K, next: PositionFields[K]) =>
    onChange({ ...value, [key]: next });
  const priceHint = priceStatus === "live"
    ? entryManuallyEdited
      ? "Manual entry price. Live quotes will not overwrite it."
      : "Following the latest Delta price. Edit this field to set your own entry."
    : priceStatus === "connecting"
      ? "Waiting for the live price to fill this field."
      : "Live feed unavailable. Verify this price before calculating.";
  const leverageOptions = getLeverageOptions(contract, value.leverage);
  const fundingIntervalHours = contract?.fundingIntervalSeconds
    ? contract.fundingIntervalSeconds / 3600
    : null;

  return (
    <section className="panel position-panel">
      <div className="direction-switch" role="group" aria-label="Position direction">
        <button
          type="button"
          className={`direction-button direction-long ${value.side === "long" ? "direction-selected" : ""}`}
          aria-pressed={value.side === "long"}
          onClick={() => set("side", "long")}
        >
          <ArrowUpRight size={17} /> Long
        </button>
        <button
          type="button"
          className={`direction-button direction-short ${value.side === "short" ? "direction-selected" : ""}`}
          aria-pressed={value.side === "short"}
          onClick={() => set("side", "short")}
        >
          <ArrowDownRight size={17} /> Short
        </button>
      </div>

      <div className="form-grid">
        <div className="entry-field">
          <PriceField
            id="entry-price"
            label="Entry price"
            value={value.entryPrice}
            onChange={(next) => {
              set("entryPrice", next);
              onEntryEdit();
            }}
            status={priceStatus}
          />
          <p className="helper-text">{priceHint}</p>
        </div>
        <PriceField
          id="exit-price"
          label="Exit price"
          value={value.exitPrice}
          onChange={(next) => set("exitPrice", next)}
        />
        <div className="quantity-field">
          <label className="field-label" htmlFor="quantity">Quantity <span className="label-note">contracts</span></label>
          <input
            id="quantity"
            className="input-control"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="0"
            value={value.quantity}
            onChange={(event) => set("quantity", event.target.value)}
          />
        </div>
      </div>

      <div className="calculator-options">
        <div className="form-grid">
          <div>
            <label className="field-label" htmlFor="entry-execution">Entry fee type</label>
            <select
              id="entry-execution"
              className="input-control input-select"
              value={value.entryExecution}
              onChange={(event) => set("entryExecution", event.target.value as ExecutionType)}
            >
              <option value="maker">Maker</option>
              <option value="taker">Taker</option>
            </select>
            <p className="helper-text">{feeRateLabel(contract, value.entryExecution)}</p>
          </div>
          <div>
            <label className="field-label" htmlFor="exit-execution">Exit fee type</label>
            <select
              id="exit-execution"
              className="input-control input-select"
              value={value.exitExecution}
              onChange={(event) => set("exitExecution", event.target.value as ExecutionType)}
            >
              <option value="maker">Maker</option>
              <option value="taker">Taker</option>
            </select>
            <p className="helper-text">{feeRateLabel(contract, value.exitExecution)}</p>
          </div>
          <div>
            <label className="field-label" htmlFor="leverage">Isolated leverage</label>
            <select
              id="leverage"
              className="input-control input-select"
              value={value.leverage}
              disabled={!leverageOptions.length}
              onChange={(event) => set("leverage", event.target.value)}
            >
              {leverageOptions.map((leverage) => (
                <option key={leverage} value={leverage}>{leverage}x</option>
              ))}
            </select>
            <p className="helper-text">
              Delta max: {contract?.defaultLeverage ? `${contract.defaultLeverage}x` : "unavailable"}
            </p>
          </div>
          <div>
            <label className="field-label" htmlFor="additional-margin">Additional margin</label>
            <div className="input-suffix-wrap">
              <span className="input-prefix">$</span>
              <input
                id="additional-margin"
                className="input-control input-with-prefix"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                placeholder="0.00"
                value={value.additionalMargin}
                onChange={(event) => set("additionalMargin", event.target.value)}
              />
              <span className="input-suffix">USD</span>
            </div>
          </div>
          <div className="funding-events-field">
            <label className="field-label" htmlFor="funding-events">Funding events to include</label>
            <input
              id="funding-events"
              className="input-control"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={value.fundingEvents}
              onChange={(event) => set("fundingEvents", event.target.value)}
            />
            <p className="helper-text">
              {fundingIntervalHours
                ? `Each Delta funding event is about ${fundingIntervalHours} hours.`
                : "Funding interval unavailable from Delta specifications."}
            </p>
          </div>
        </div>
        <p className="fee-note">
          Delta product fee rates are used. 18% GST is added to trading fees; actual maker/taker
          classification depends on how each order fills.
        </p>
      </div>
    </section>
  );
}
