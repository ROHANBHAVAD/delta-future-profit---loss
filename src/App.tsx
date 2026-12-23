import { useEffect, useMemo, useState } from "react";
import { Calculator, CircleHelp } from "lucide-react";
import { calculateFees } from "./calculations/fees";
import { calculateLiquidation } from "./calculations/liquidation";
import { calculateProfitLoss } from "./calculations/profitLoss";
import { CryptoSearch } from "./components/CryptoSearch";
import { InstallButton } from "./components/InstallButton";
import { PositionInput, type PositionFields } from "./components/PositionInput";
import { ResultsCard } from "./components/ResultsCard";
import { useMarketPrice } from "./hooks/useMarketPrice";
import { getContracts } from "./services/deltaApi";
import type { Contract } from "./types/contract";
import { parsePositive } from "./utils/formatting";
import "./index.css";

interface Preferences {
  selectedSymbol?: string;
  position?: Partial<PositionFields>;
  entryManuallyEdited?: boolean;
}

const STORAGE_KEY = "delta-simple-calculator-v1";
const DEFAULT_POSITION: PositionFields = {
  side: "long",
  entryPrice: "",
  exitPrice: "",
  quantity: "",
  leverage: "10",
  additionalMargin: "",
  entryExecution: "taker",
  exitExecution: "taker",
  fundingEvents: "0"
};

function readPreferences(): Preferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? (JSON.parse(stored) as Preferences) : {};
  } catch {
    return {};
  }
}

const initialPreferences = readPreferences();

export default function App() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [contractLoading, setContractLoading] = useState(true);
  const [contractError, setContractError] = useState<string | null>(null);
  const [reloadContracts, setReloadContracts] = useState(0);
  const [selectedSymbol, setSelectedSymbol] = useState(initialPreferences.selectedSymbol ?? "BTCUSD");
  const [position, setPosition] = useState<PositionFields>(
    { ...DEFAULT_POSITION, ...initialPreferences.position }
  );
  const [entryManuallyEdited, setEntryManuallyEdited] = useState(
    initialPreferences.entryManuallyEdited ?? Boolean(initialPreferences.position?.entryPrice)
  );

  const contract = contracts.find((item) => item.symbol === selectedSymbol) ?? null;
  const market = useMarketPrice(contract?.symbol ?? null);
  const ticker = market.ticker?.symbol === contract?.symbol ? market.ticker : null;
  const marketConnected = market.connected && ticker !== null;
  const entry = parsePositive(position.entryPrice);
  const exit = parsePositive(position.exitPrice);
  const quantity = parsePositive(position.quantity);
  const leverage = parsePositive(position.leverage);
  const additionalMargin = parseNonNegative(position.additionalMargin);
  const fundingEvents = parseNonNegativeInteger(position.fundingEvents);
  const calculationTicker = marketConnected ? ticker : null;

  useEffect(() => {
    const controller = new AbortController();
    setContractLoading(true);
    setContractError(null);
    getContracts(controller.signal)
      .then((items) => {
        setContracts(items);
        setContractLoading(false);
        if (!items.some((item) => item.symbol === selectedSymbol) && items.length) {
          setSelectedSymbol(items[0].symbol);
          setPosition((previous) => ({
            ...previous,
            entryPrice: "",
            exitPrice: "",
            quantity: ""
          }));
          setEntryManuallyEdited(false);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setContractError(error instanceof Error ? error.message : "Could not load Delta contracts.");
        setContractLoading(false);
      });
    return () => controller.abort();
  }, [reloadContracts]);

  useEffect(() => {
    if (marketConnected && ticker && !entryManuallyEdited) {
      setPosition((previous) =>
        previous.entryPrice === String(ticker.lastPrice)
          ? previous
          : { ...previous, entryPrice: String(ticker.lastPrice) }
      );
    }
  }, [marketConnected, ticker, entryManuallyEdited]);

  useEffect(() => {
    const maximum = Number(contract?.defaultLeverage);
    const current = Number(position.leverage);
    if (Number.isFinite(maximum) && maximum >= 1 && Number.isFinite(current) && current > maximum) {
      setPosition((previous) => ({ ...previous, leverage: String(maximum) }));
    }
  }, [contract?.defaultLeverage, contract?.symbol, position.leverage]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ selectedSymbol, position, entryManuallyEdited } satisfies Preferences)
      );
    } catch {
      // Storage may be disabled or full; calculator state remains available for this visit.
    }
  }, [selectedSymbol, position, entryManuallyEdited]);

  const result = useMemo(() => {
    if (!contract || entry === null || exit === null || quantity === null) return null;
    return calculateProfitLoss({ side: position.side, entryPrice: entry, exitPrice: exit, quantity }, contract);
  }, [contract, entry, exit, quantity, position.side]);

  const fees = useMemo(() => {
    if (!contract || entry === null || exit === null || quantity === null) return null;
    if (fundingEvents === null) {
      return { available: false as const, reason: "Funding events must be a non-negative whole number." };
    }
    return calculateFees(
      {
        side: position.side,
        entryPrice: entry,
        exitPrice: exit,
        quantity,
        entryExecution: position.entryExecution,
        exitExecution: position.exitExecution,
        fundingEvents
      },
      contract,
      calculationTicker
    );
  }, [
    contract,
    entry,
    exit,
    quantity,
    position.side,
    position.entryExecution,
    position.exitExecution,
    fundingEvents,
    calculationTicker
  ]);

  const liquidation = useMemo(() => {
    if (!contract) return { available: false as const, reason: "Select a contract to estimate liquidation." };
    if (entry === null || quantity === null || leverage === null || additionalMargin === null) {
      return {
        available: false as const,
        reason: "Enter a valid entry price, quantity, leverage, and additional margin."
      };
    }
    return calculateLiquidation(contract, {
      side: position.side,
      entryPrice: entry,
      quantity,
      leverage,
      additionalMargin,
      markPrice: calculationTicker?.markPrice ?? null
    });
  }, [contract, entry, quantity, leverage, additionalMargin, position.side, calculationTicker]);

  function selectContract(next: Contract) {
    setSelectedSymbol(next.symbol);
    setPosition((previous) => ({
      ...previous,
      leverage:
        next.defaultLeverage && Number.isFinite(Number(next.defaultLeverage))
          ? String(Math.min(Number(previous.leverage) || 1, Number(next.defaultLeverage)))
          : previous.leverage,
      entryPrice: "",
      exitPrice: "",
      quantity: ""
    }));
    setEntryManuallyEdited(false);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <div className="brand-mark"><Calculator size={19} strokeWidth={2.2} /></div>
          <div>
            <h1 className="brand-title">DELTA CALCULATOR</h1>
            <p className="brand-caption">FUTURES PROFIT &amp; LOSS</p>
          </div>
        </div>
        <InstallButton />
      </header>

      <section className="panel search-panel">
        <CryptoSearch
          contracts={contracts}
          selected={contract}
          loading={contractLoading}
          error={contractError}
          onSelect={selectContract}
        />
        {contractError && (
          <div className="api-error">
            <p className="input-error">{contractError}</p>
            <button type="button" className="text-button" onClick={() => setReloadContracts((value) => value + 1)}>
              Retry
            </button>
          </div>
        )}
      </section>

      <PositionInput
        value={position}
        contract={contract}
        onChange={setPosition}
        entryManuallyEdited={entryManuallyEdited}
        onEntryEdit={() => setEntryManuallyEdited(true)}
        priceStatus={marketConnected ? "live" : market.loading ? "connecting" : "disconnected"}
      />

      <ResultsCard result={result} fees={fees} liquidation={liquidation} />

      <p className="safety-note">
        <CircleHelp size={15} />
        <span>
          Informational estimates only, not financial advice. Futures are high risk; no orders or
          account access.
        </span>
      </p>

      <footer className="app-footer">
        <span>Prices refresh every 4 seconds</span>
        <span>Live prices are not cached offline</span>
        <a className="install-link" href="/?install=1">Install link</a>
      </footer>
    </main>
  );
}

function parseNonNegative(value: string): number | null {
  if (value.trim() === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parseNonNegativeInteger(value: string): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}
