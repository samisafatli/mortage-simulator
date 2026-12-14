# Amortiza+ — Mortgage Simulator

A home-loan simulator for the Brazilian market, built with **React Native (Expo)**, **Expo Router**, **React Native Paper** and **TypeScript**.

## Features

- **SAC** (decreasing installments) and **Price** (fixed installments) amortization systems
- Live input masks, per-field validation and hints (down-payment %, equivalent monthly rate, number of installments)
- Result screen with first/last installment, total interest, total paid, a **SAC vs Price comparison** and a yearly **outstanding-balance chart**
- Full month-by-month schedule (virtualized list)
- **Export to PDF**: a report with inputs, results, insurance/fees, extras, SAC vs Price and the yearly schedule, shared through the system share sheet
- Save, reopen, edit, share and delete simulations (stored locally with AsyncStorage)
- Optional **insurance (MIP/DFI), monthly admin fee and TR** in the installment
- **Extra (early) amortization**: one-off, monthly or yearly extra payments, reducing the term or the installment, with interest and time saved
- Light and dark themes following the system setting

> Estimates only: MIP depends on the borrower's age and each bank has its own rates — check the bank's proposal.

## Project structure

```
app/                  # Routes (Expo Router) — only screens live here
  _layout.tsx         # Providers (Paper + navigation theme) and Stack
  index.tsx           # Home
  loan/form.tsx       # Simulation form
  loan/summary.tsx    # Result + schedule
  loan/saved.tsx      # Saved simulations
components/           # Reusable UI (header, dialog, chart, schedule table…)
constants/            # Texts (pt-BR) and theme
hooks/                # Color-scheme hooks
lib/                  # Pure logic: amortization, formatting, validation, storage
  __tests__/          # Jest unit tests
styles/               # Layout-only StyleSheets (colors come from the theme)
```

## Running

```sh
npm install
npm start          # then open in Expo Go, an Android emulator or the iOS simulator
```

### Web app (PWA)

The web version is published at `/projects/amortiza` (set in `app.json` → `experiments.baseUrl`, mirrored in `constants/web.ts`). It is installable ("Add to Home screen") and works offline through a service worker.

```sh
npm run build:web   # static export to dist/ + PWA tags (manifest, icons, theme color)
```

Upload the contents of `dist/` to the site so that `dist/index.html` is served at `https://<site>/projects/amortiza/`. The host must serve `loan/form.html` for `/projects/amortiza/loan/form` (clean URLs); Vercel, Netlify, Cloudflare Pages and GitHub Pages do this by default.

**Vercel:** this repo deploys as its own Vercel project (`vercel.json`: build `npm run build:web`, output `dist/`, clean URLs, and `/projects/amortiza/*` mapped to the build). The main site then proxies the path with a rewrite:

```json
{ "source": "/projects/amortiza/:path*", "destination": "https://<amortiza-project>.vercel.app/projects/amortiza/:path*" }
```

PWA files live in `public/` (`manifest.json`, `sw.js`, `icons/`).

Other scripts:

| Script              | What it does                     |
| ------------------- | -------------------------------- |
| `npm test`          | Run unit tests once              |
| `npm run test:watch`| Run tests in watch mode          |
| `npm run typecheck` | TypeScript check                 |
| `npm run lint`      | ESLint                           |
| `npm run build`     | Production build with EAS        |
| `npm run build:web` | Static web build (PWA) in `dist/` |

## Calculation

The interest rate entered is the **effective annual rate** (as quoted by Brazilian banks), converted to the equivalent monthly rate:

$$i = (1 + i_{a})^{1/12} - 1$$

With principal $P$ (property value − down payment) and $n$ monthly installments:

**Price** — fixed installment:

$$A = P \cdot \frac{i(1+i)^n}{(1+i)^n - 1}$$

**SAC** — fixed amortization $P/n$; installment $k$ is

$$A_k = \frac{P}{n} + i \cdot \left(P - (k-1)\frac{P}{n}\right)$$

The last installment settles any floating-point residue so the balance always ends at exactly zero.

**Insurance, fees and TR** (optional). Each month $k$, with balance $B$ before the payment:

1. TR corrects the balance: $B \leftarrow B(1 + tr)$
2. Interest: $J_k = i \cdot B$
3. Amortization is recomputed on the corrected balance and the $r$ remaining months — SAC: $B / r$; Price: $PMT(B, i, r) - J_k$. Without TR this is the same as the formulas above.
4. MIP $= mip \cdot B$, DFI $= dfi \cdot$ property value, plus the fixed admin fee.

Installment $= $ amortization $+ J_k +$ MIP $+$ DFI $+$ admin fee.

**Extra amortization** (optional). The month's extra payment reduces the balance after the installment.

- *Reduce installment*: amortization keeps being recomputed on the balance and remaining months, so the next installments drop and the term stays.
- *Reduce term*: the original contract (without extras) runs alongside; SAC keeps its amortization and Price keeps its installment, so the balance reaches zero earlier.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
