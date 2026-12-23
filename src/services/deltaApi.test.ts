import { afterEach, describe, expect, it, vi } from "vitest";
import { getContracts, getTicker } from "./deltaApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Delta API client", () => {
  it("surfaces proxy errors instead of treating failed market requests as data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () =>
        new Response(JSON.stringify({ error: "Delta Exchange could not provide live prices." }), {
          status: 502,
          headers: { "Content-Type": "application/json" }
        })
      )
    );

    await expect(getContracts()).rejects.toThrow("Delta Exchange could not provide live prices.");
    await expect(getTicker("BTCUSD")).rejects.toThrow("Delta Exchange could not provide live prices.");
  });
});
