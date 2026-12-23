import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { Contract } from "../types/contract";

interface CryptoSearchProps {
  contracts: Contract[];
  selected: Contract | null;
  loading: boolean;
  error: string | null;
  onSelect: (contract: Contract) => void;
}

export function CryptoSearch({ contracts, selected, loading, error, onSelect }: CryptoSearchProps) {
  const [query, setQuery] = useState(selected?.symbol ?? "");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) setQuery(selected?.symbol ?? "");
  }, [open, selected?.symbol]);

  const matches = useMemo(() => {
    const normalized = query.trim().toUpperCase();
    return contracts
      .filter(
        (contract) =>
          !normalized ||
          contract.symbol.includes(normalized) ||
          contract.underlying.includes(normalized)
      )
      .slice(0, 40);
  }, [contracts, query]);

  function choose(contract: Contract) {
    onSelect(contract);
    setQuery(contract.symbol);
    setOpen(false);
  }

  return (
    <div className="search-wrap">
      <label className="field-label" htmlFor="contract-search">Futures contract</label>
      <div className={`search-box ${open ? "search-box-open" : ""}`}>
        <Search size={18} aria-hidden="true" className="muted-icon" />
        <input
          id="contract-search"
          value={query}
          placeholder={loading ? "Loading contracts…" : "Search BTC, ETH, SOL…"}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value.toUpperCase());
            setOpen(true);
          }}
          aria-expanded={open}
          aria-controls="contract-options"
          role="combobox"
          aria-autocomplete="list"
          aria-activedescendant={undefined}
        />
        <ChevronDown size={17} aria-hidden="true" className="muted-icon" />
      </div>
      {open && (
        <>
          <button className="search-dismiss" aria-label="Close contract list" onClick={() => setOpen(false)} />
          <div className="search-options" id="contract-options" role="listbox">
            {error ? (
              <p className="search-message error-text">{error}</p>
            ) : loading ? (
              <p className="search-message">Loading Delta contracts…</p>
            ) : matches.length ? (
              matches.map((contract) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={contract.symbol === selected?.symbol}
                  className="contract-option"
                  key={contract.id}
                  onClick={() => choose(contract)}
                >
                  <span className="contract-symbol">{contract.symbol}</span>
                  <span className="contract-detail">{contract.underlying} · Perpetual</span>
                </button>
              ))
            ) : (
              <p className="search-message">No matching futures contracts.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
