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

Net P&L subtracts the contract's live Delta API maker or taker commission rate for each fill, plus 18% GST on those trading fees, as described on Delta's [fee page](https://www.delta.exchange/fees). The fee selectors are independent for entry and exit. Actual maker/taker classification depends on how an order fills; private account discounts, slippage, and taxes other than the published GST are not known to this public-data calculator.

Funding is an estimate based on the selected number of funding events, the current Delta ticker funding rate, and the current index price. Delta's [funding guide](https://guides.delta.exchange/delta-exchange-india-user-guide/derivatives-guide/docs.md) explains that funding is exchanged between longs and shorts at scheduled events and rates can change. It is not a guaranteed forecast of future payments.

The liquidation display uses Delta's [isolated liquidation guide](https://guides.delta.exchange/delta-exchange-india-user-guide/trading-guide/margin-explainer/margin-explainer/liquidation-of-isolated-margin-positions.md) and [margin guide](https://guides.delta.exchange/delta-exchange-india-user-guide/trading-guide/margin-explainer/margin-explainer.md): available contract margin floors, scaling factors, and maximum-leverage notional are read from the public product API; the user supplies leverage and optional additional isolated margin. The estimate solves for the mark price where position margin after unrealized P&L reaches maintenance margin. It assumes isolated margin and does not know the user's actual allocated margin, account adjustments, or fees/funding already applied. Cross-margin liquidation is not estimated. If required Delta specifications are missing or the selected leverage exceeds the product limit, the app clearly reports the estimate as unavailable. Delta uses mark price, not last-traded price, to trigger liquidation.

The calculator supports USD-settled linear perpetuals only. It does not include settlement charges for expiring products, liquidation penalties, slippage, deposit/withdrawal fees, or taxes beyond the published GST calculation.

## Vercel deployment

1. Sign in at [Vercel](https://vercel.com) and choose **Add New → Project**.
2. Import `ROHANBHAVAD/delta-future-profit---loss` from GitHub.
3. Use the Vite preset, build command `npm run build`, and output directory `dist`.
4. Choose **Deploy**. Vercel serves the public-data functions from `api/` at the same origin as the app. Future pushes to `main` deploy automatically.
5. After deployment, open `/api/products` and `/api/ticker/BTCUSD` on your Vercel domain. Both should return JSON; the ticker response should include a current `lastPrice`.

You can also deploy from this folder with the Vercel CLI:

```bash
npx vercel@latest login
npx vercel@latest
npx vercel@latest --prod
```

No secrets or environment variables are required. No account or trading endpoints are used.

## Install the PWA

The app shows its install dialog on each visit until installed. Browser security rules prevent a website from forcing or repeatedly displaying the native install confirmation: visitors must tap **Install app**, then accept or cancel in the browser's own dialog. When a browser does not support that prompt, its menu can be used to choose **Install app** or **Add to Home screen**.

Share an install link by adding `?install=1` to the deployed site URL, for example `https://your-project.vercel.app/?install=1`. The site also shows an **Install link** in its footer. Deploy over HTTPS. On Android Chrome, the manifest uses standalone mode and 192px/512px icons. The service worker precaches static app assets only; live market data is never cached as current.

## Disclaimer

This is an informational calculator, not financial advice or a trading service, and it is not intended to cause harm. It never accesses exchange accounts or places trades. Crypto futures are high risk and can result in substantial losses. Net P&L and liquidation prices are estimates, not account-specific guarantees; fee tiers, funding, margin allocations, and exchange specifications can change. Verify costs and liquidation details in Delta Exchange before making financial decisions.
