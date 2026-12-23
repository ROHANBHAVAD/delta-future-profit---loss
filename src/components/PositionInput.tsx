import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { PositionSide } from "../types/contract";

export interface PositionFields {
  side: PositionSide;
  entryPrice: string;
  exitPrice: string;
  quantity: string;
}

interface PositionInputProps {
  value: PositionFields;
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

export function PositionInput({ value, onChange, entryManuallyEdited, onEntryEdit, priceStatus }: PositionInputProps) {
  const set = <K extends keyof PositionFields>(key: K, next: PositionFields[K]) =>
    onChange({ ...value, [key]: next });

  const priceHint = priceStatus === "live"
    ? entryManuallyEdited
      ? "Manual entry price. Live quotes will not overwrite it."
      : "Following the latest Delta price. Edit this field to set your own entry."
    : priceStatus === "connecting"
      ? "Waiting for the live price to fill this field."
      : "Live feed unavailable. Verify this price before calculating.";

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
        <PriceField id="exit-price" label="Exit price" value={value.exitPrice} onChange={(next) => set("exitPrice", next)} />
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
    </section>
  );
}
