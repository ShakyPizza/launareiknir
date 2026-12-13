# Launareiknir

Static small website calculator for visualizing monthly salary, withholding tax, and pension savings in Iceland.

## About The Repository

This repository contains a small Vite web app written in JavaScript with TypeScript checking for exploring how Icelandic monthly gross salary is split into take-home pay, withholding tax, pension fund contributions, and optional additional private pension savings.

## Goal

The goal of the project is to provide a simple, transparent salary calculator for a typical salaried worker in Iceland, using the verified active tax profile and showing the result in a clear visual breakdown.

## Live Site

[https://launareiknir.benediktorri.is](https://launareiknir.benediktorri.is)

## Sources

The active tax year, effective dates, verified monthly amounts, annual employer assumptions and official source links are maintained in [`js/tax-tables.js`](js/tax-tables.js). HTML metadata and visible figures are rendered from that profile by Vite; JSON-LD descriptions are deliberately year-neutral. The employer cost subtotal excludes social security tax and other employer costs.

## Annual rollover checklist

1. Obtain final published withholding brackets, personal allowance, general social security rate and applicable pension rules from Skatturinn and relevant official sources. Check employer and vacation assumptions against the applicable agreements. Do not copy the previous year or use a budget proposal as final data.
2. Add a complete versioned profile with `year`, `effectiveFrom`, exclusive `effectiveUntil`, `verifiedAt`, `status: 'verified'`, all amounts, rates and source URLs. Keep historical data unchanged; the pending 2027 marker is not a calculable profile.
3. Change `CURRENT_TAX_PROFILE` only after approval and on/after its effective date. Review rendered metadata, bracket explanations, FAQ, sources and displayed pension rates. Year-neutral structured data must stay consistent with visible FAQ copy.
4. Keep 2026 regression tests; add the new year's official bracket-boundary, allowance and default-salary fixtures. Run `npm test`, `npm run typecheck`, `npm run build` and review the built HTML and browser behavior.
5. Open a draft PR, review the diff and CI, and obtain owner approval before merging. A push to `main` deploys automatically. Do not merge unverified data.
6. If no verified update is available at January 1 UTC, the public UI blocks calculations and shows a warning. An open tab is checked every minute as well. Historical calculation functions remain testable independently of the clock.

## Run Locally

```bash
npm install
npm run dev
```
## Build And Test

```bash
npm run test
npm run typecheck
npm run build
```

## Deployment

Pull requests targeting `main` and pushes to `main` run the test, typecheck, and
production build checks. Pushes to `main` then run the serialized self-hosted
deployment by invoking `sudo -n /opt/launareiknir/deploy.sh` with no arguments,
using the runner's existing sudo rule. The script fast-forwards the server's
`main` checkout to the fetched remote `main`, refuses local changes or divergent
history, and rebuilds and restarts the service through `/opt/traefik`.

The verification gate applies to the triggering commit. Deployment fetches the
latest `main`, which may have advanced since that verification run.
