# ActuaryLab v0.5.0 — Actuarial Workbench

A Thai-language, browser-local non-life actuarial analytical workbench. The previous fictional company, sample portfolio, simulated operating calendar, automatic training tasks, and seeded assumptions have been removed from the deployed application. The workspace starts empty. The legacy simulation localStorage key is removed when this version opens. Tests contain small generated test fixtures **only in tests and browser CI**, not in the deployed assets.

## Intended use and boundaries
This is a real calculation tool under development, **not a certified commercial actuarial system**, a regulatory filing solution, or an approved corporate data environment. Use only authorized, anonymized data after employer/security approval. No authentication, role-based access, multi-user database, server audit log, encryption-at-rest controls or organizational review workflow are implemented. Data is held in the browser's memory; no upload to an API, telemetry, or automatic persistence. The public host still serves executable code and sees ordinary HTTP requests. For actual confidential data, run a reviewed pinned version on an employer-managed environment rather than a public website. Do not enter personal or sensitive identifiers, including in categories and notes. A reload discards the working session. Export evidence before leaving and keep the original authorized data in your approved system.

## Data contract (CSV, UTF-8, THB)
Valuation at December 31 of an explicitly supplied Gregorian year. Each file has a header and at most 100,000 records / 10 MB; no auto-detection or external data connections. Extra columns are rejected, and the tool does not verify anonymization itself.
- Policies: required `id,year,exposure,premium`; optional `segment`. IDs are unique pseudonyms for risk-unit/year records. Split multiyear contracts into distinct records. Exposure is earned policy-year in (0,1]; premium is gross earned premium in THB, nonnegative.
- Claims: `id,policy,year,reportYear,amount,paid`. One record per claim, unique pseudonymous claim IDs; the link refers to the risk-unit/year in policies; year is accident year and reportYear is reporting year. Use current gross reported incurred (paid + case estimates), before reinsurance/recoveries, and cumulative paid on the same valuation basis. Negative amounts and paid > incurred are unsupported. Zero claims: header only. Import does not check completeness against a source system.
- Incurred development triangle: `year,development,cumulative`. Actual historical valuation snapshots, one cell per accident year/development age in years (0 = end of accident year), contiguous 2–25 accident years ending at valuation year. Cumulative incurred nonnegative but may decrease. Required diagonal reconciles to imported current claim records within THB 0.01 per year, with exposure in every triangle year. This is a separate file, **not reconstructed from current claims**. Claims outside triangle years are excluded from reserve analysis.

## Working methods
1. Import data, verify schema, IDs, amounts, dates, links; review actual annual/segment metrics and export aggregates.
2. Pricing: select a base accident year; load reported experience if desired, select future exposure, selected frequency/severity, cumulative frequency/severity adjustment, fixed and variable expenses, offered premium and profit margin. All economic assumptions must be explicitly entered. The tool does not infer ultimate losses, development adjustments, trends, or tax. Variable expense and margin are shares of gross premium.
3. Reserving: import actual cumulative incurred triangle and reconcile. Use observed volume-weighted or manually selected development factors, explicit tail, optional ELR for BF and stress. Signed Chain Ladder IBNR is retained when development decreases; BF is unavailable if any CDF < 1. No confidence intervals or regulatory capital. Stress adds a percentage of absolute IBNR, not case reserves.
4. GLM: user chooses a holdout year before valuation, earlier years for training, a portfolio year and forecast target. Poisson with exposure offset and positive-severity Gamma log-link. Optional one categorical segment and year term, ridge. Rejects missing/unknown category levels if segment selected, zero-cost claims in train/holdout (to preserve consistent count/severity definition), and insufficient observations. Model uses current reported claim values rather than as-of historical claim snapshots. Maturity, appropriateness, overfitting and extrapolation must be assessed by the analyst. Minimum data checks are not credibility certification. Export diagnostics and segment predictions; apply forecast to pricing only as a deliberate choice.
5. Monte Carlo: choose a saved Pricing run, enter severity CV and stresses, and simulate conditional compound Poisson–Gamma annual losses. This is a forecast distribution, not actual claims or a fake portfolio. Independent counts/severities and fixed premium/expenses; risk measures not regulatory capital.
6. Evidence: calculations store run ID, source file SHA-256, valuation date basis, currency, release, timestamp, inputs, model output, rationale; reports reference a specific run and include purpose, conclusion, limitations. Export JSON and CSV. Evidence is not signed or tamper-proof, nor an enterprise audit log. No policy-level export or data persistence by default.

## Run
Requires Node.js 20+ (22 recommended).
```sh
npm test
npm run build
python3 -m http.server 8080 --directory dist
```
Open http://localhost:8080 (secure localhost context for SHA-256). Use a reviewed commit on a trusted machine. For production organizational deployment, require approval, access controls, retention policy and independent model verification before use.

## Cloudflare
Existing Worker actuarylab, production branch main; root repository root; optional build command `npm run build`; deploy command `npm run deploy` (or `npx wrangler deploy`); static assets deployed from public/. See [Cloudflare guide](docs/CLOUDFLARE.md). `/version.json` verifies the served version. The Worker configuration enables workers.dev but cannot provision the account subdomain. Do not use a public deployment for actual confidential information. CI runs unit tests, Chromium workflow smoke tests using test-only data, and Wrangler dry-run.
