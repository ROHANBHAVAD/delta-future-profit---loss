# Delta Simple Calculator

A lightweight, mobile-first calculator for Delta Exchange India crypto futures profit/loss and liquidation price using public market data. Search a contract, start with its latest live price as the entry, enter an exit price and quantity, and see profit or loss. Liquidation price is reported as unavailable when Delta's public data is insufficient for a reliable estimate. The calculator never connects to an account or places trades.

## Stack

- React, TypeScript, Vite, Tailwind CSS and Lucide React
- Delta Exchange India public REST API through Vercel serverless functions
- `vite-plugin-pwa` for the installable app shell
- LocalStorage for the selected contract and calculator inputs

## Install and run

Requires Node.js 20 or later and npm.

```bash
npm install
npm run dev
```

Run checks and a production build:

```bash
npm test
npm run typecheck
npm run build
npm run preview
```

The Vite development server includes a small middleware that runs the same `/api` handlers locally, so `npm run dev` can fetch live Delta prices without a separate proxy service. On Vercel, the handlers in `api/` run as serverless functions.

## Market data and calculations

The serverless routes use Delta Exchange India's public endpoints:

- `GET https://api.india.delta.exchange/v2/products?page_size=3000`
- `GET https://api.india.delta.exchange/v2/tickers/{symbol}`

Only live, operational, USD-settled vanilla perpetual futures with a positive product `contract_value` are listed. Prices refresh every four seconds, must have a fresh exchange timestamp, and are not cached by the app or service worker. Entry follows the selected contract's latest last-traded price until the user edits Entry; then it stays at that manual value. A failed or stale feed is shown as disconnected.

P&L uses the contract-specific API multiplier:

- Long = `(exit price - entry price) × quantity × contract_value`
- Short = `(entry price - exit price) × quantity × contract_value`

The result is gross P&L in USD, before trading fees and funding. This simple interface does not estimate those items.

**Liquidation price is intentionally unavailable.** Delta's [isolated liquidation guide](https://guides.delta.exchange/delta-exchange-india-user-guide/trading-guide/margin-explainer/margin-explainer/liquidation-of-isolated-margin-positions.md) and [margin guide](https://guides.delta.exchange/delta-exchange-india-user-guide/trading-guide/margin-explainer/margin-explainer.md) describe position-margin and position-size risk-tier requirements. Public product data does not expose all required risk tiers or the user's actual allocated margin. A liquidation price cannot be safely computed from just entry and quantity, so the app says so rather than showing an invented estimate.

## Vercel deployment

1. Put the project in a GitHub repository and push the files.
2. In Vercel, choose **Add New → Project** and import that GitHub repository.
3. Use the Vite preset, build command `npm run build`, and output directory `dist`.
4. Choose **Deploy**. Vercel serves the public-data functions from `api/` at the same origin as the app.
5. After deployment, open `/api/products` and `/api/ticker/BTCUSD` on your Vercel domain. Both should return JSON; the ticker response should include a current `lastPrice`.

You can also deploy from this folder with the Vercel CLI:

```bash
npx vercel@latest login
npx vercel@latest
npx vercel@latest --prod
```

No secrets or environment variables are required. No account or trading endpoints are used.

## Install the PWA

Deploy over HTTPS or open a production preview. On Android Chrome, choose **Install app** / **Add to Home screen**. The manifest uses standalone mode and 192px/512px icons. The service worker precaches static app assets only; live market data is never cached as current.
