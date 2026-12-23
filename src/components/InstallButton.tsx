import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function isAppInstalled() {
  const standaloneNavigator = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    standaloneNavigator.standalone === true
  );
}

export function InstallButton() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [isOpen, setIsOpen] = useState(() => !isAppInstalled());
  const [installMessage, setInstallMessage] = useState<string | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPromptEvent(null);
      setIsOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  async function requestInstall() {
    if (!promptEvent) return;
    setInstallMessage(null);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      setPromptEvent(null);
      if (choice.outcome === "accepted") {
        setIsOpen(false);
      } else {
        setInstallMessage("No installation was started. You can try again from your browser menu.");
      }
    } catch (error) {
      setInstallMessage(
        error instanceof Error ? error.message : "The browser could not open its install prompt."
      );
    }
  }

  return (
    <>
      {!isAppInstalled() && (
        <button type="button" className="install-button" onClick={() => setIsOpen(true)}>
          <Download size={15} /> Install
        </button>
      )}

      {isOpen && !isAppInstalled() && (
        <div className="install-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsOpen(false);
        }}>
          <section
            className="install-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            aria-describedby="install-description"
          >
            <button
              type="button"
              className="install-close"
              aria-label="Close install dialog"
              onClick={() => setIsOpen(false)}
            >
              <X size={18} />
            </button>
            <div className="install-dialog-icon"><Download size={21} /></div>
            <p className="eyebrow">DELTA SIMPLE CALCULATOR</p>
            <h2 id="install-title">Install this app?</h2>
            <p id="install-description" className="install-description">
              Add the calculator to your home screen for quick access. Tap Install to open your
              browser&apos;s confirmation; choose Install or Cancel there.
            </p>
            {!promptEvent && (
              <p className="install-help">
                If your browser does not show an install button, use its menu and choose
                <strong> Install app</strong> or <strong>Add to Home screen</strong>.
              </p>
            )}
            <p className="install-disclaimer">
              <strong>Disclaimer:</strong> This is an informational calculator, not financial
              advice or a trading service, and it is not intended to cause harm. It never accesses
              accounts or places trades. Crypto futures are high risk; calculations are estimates
              and liquidation may be unavailable when reliable data is missing.
            </p>
            {installMessage && <p className="install-message" role="status">{installMessage}</p>}
            <div className="install-actions">
              {promptEvent && (
                <button type="button" className="install-confirm" onClick={() => void requestInstall()}>
                  <Download size={15} /> Install app
                </button>
              )}
              <button type="button" className="install-dismiss" onClick={() => setIsOpen(false)}>
                Not now
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
