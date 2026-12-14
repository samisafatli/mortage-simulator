<p align="center">
  <img src="assets/images/logo.png" width="96" alt="Amortiza+ logo" />
</p>

# Amortiza+ — Mortgage Simulator

A home-loan simulator for the Brazilian market, built with **React Native (Expo)**, **Expo Router**, **React Native Paper** and **TypeScript**.

**Use it now:** https://amortizamais.samisafatli.com (installable web app; works on phone and desktop)

## Features

- **SAC** (decreasing installments) and **Price** (fixed installments) amortization systems
- Live input masks, per-field validation and hints (down-payment %, equivalent monthly rate, number of installments)
- Result screen with first/last installment, total interest, total paid, a **SAC vs Price comparison** and a yearly **outstanding-balance chart**
- Full month-by-month schedule (virtualized list)
- **Export to PDF**: a report with inputs, results, insurance/fees, extras, SAC vs Price and the yearly schedule, shared through the system share sheet
- Save, reopen, edit, share and delete simulations (stored locally with AsyncStorage)
- Optional **insurance (MIP/DFI), monthly admin fee and TR** in the installment
- **Extra (early) amortization**: one-off, monthly or yearly extra payments, reducing the term or the installment, with interest and time saved
- **Light and dark themes**: automatic (follows the system), light or dark, chosen from the sun/moon button and saved on the device
- **Responsive layout**: single column on phones; on tablets and desktops (≥ 900px) the form uses two columns, the result shows the summary beside the schedule, and saved simulations become a grid
- **Installable web app (PWA)** with offline support, app icons and a link preview card for sharing

> Estimates only: MIP depends on the borrower's age and each bank has its own rates — check the bank's proposal.

## Project structure

```
app/                  # Routes (Expo Router) — only screens live here
  _layout.tsx         # Providers (theme preference, Paper, navigation) and Stack
  index.tsx           # Home
  loan/form.tsx       # Simulation form
  loan/summary.tsx    # Result + schedule
  loan/saved.tsx      # Saved simulations
components/           # Reusable UI (header, theme menu, dialog, chart, schedule table…)
constants/            # Texts (pt-BR), theme colors, web base path
contexts/             # Theme preference (system / light / dark), persisted
hooks/                # Color scheme and responsive breakpoints
lib/                  # Pure logic: amortization, formatting, validation, storage,
                      # PDF report, brand logo, web helpers
  __tests__/          # Jest unit tests
styles/               # Layout-only StyleSheets (colors come from the theme)
public/               # Web-only files: manifest, service worker, icons, link preview image
scripts/              # Post-build script that adds the PWA tags to the web export
assets/images/        # App icon, adaptive icon, splash, favicon and logo
```

## Running

```sh
npm install
npm start          # then open in Expo Go, an Android emulator or the iOS simulator
npm run web        # or run it in the browser at http://localhost:8081
```

### Web app (PWA)

The web version is published at **https://amortizamais.samisafatli.com**. It is installable ("Add to Home screen") and works offline through a service worker.

Every push to `main` deploys it to GitHub Pages (`.github/workflows/deploy-web.yml`): tests, then `npm run build:web`, then upload of `dist/`.

```sh
npm run build:web   # static export to dist/ + PWA tags, 404.html and .nojekyll
```

- PWA files live in `public/` (`manifest.json`, `sw.js`, `icons/`, `og-image.png`).
- The link preview tags use `SITE_URL` (default `https://amortizamais.samisafatli.com`); set it when building for another address.
- The app is served from the domain root. To serve it under a path instead, set `experiments.baseUrl` in `app.json`, `WEB_BASE_PATH` in `constants/web.ts` and the paths in `public/manifest.json`.

Other scripts:

| Script              | What it does                     |
| ------------------- | -------------------------------- |
| `npm test`          | Run unit tests once              |
| `npm run test:watch`| Run tests in watch mode          |
| `npm run typecheck` | TypeScript check                 |
| `npm run lint`      | ESLint                           |
| `npm run build`     | Production build with EAS        |
| `npm run web`       | Dev server in the browser        |
| `npm run build:web` | Static web build (PWA) in `dist/` |

## CI

Pull requests and pushes to `main` run tests, typecheck and lint (`.github/workflows/ci.yml`).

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
