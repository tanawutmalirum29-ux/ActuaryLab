# ActuaryLab v0.4.0

เว็บจำลองสำนักงานนักคณิตศาสตร์ประกันภัยรถยนต์ภาษาไทย ฝึกวิเคราะห์ข้อมูล คำนวณเบี้ย เงินสำรอง และทำรายงาน โดยใช้ข้อมูลสังเคราะห์ ไม่ใช่ข้อมูลลูกค้าจริงหรือเครื่องมือกำหนดเบี้ยเชิงพาณิชย์

## Run locally
Requires Node.js 20+ (no dependencies).
```sh
npm test
npm run build
python3 -m http.server 8080 --directory dist
```
Open http://localhost:8080.

## Cloudflare Pages (Git integration)
- Dashboard > Workers & Pages > Create > Pages > Connect to Git
- Select this repository; production branch: main
- Framework preset: None
- Build command: npm run build
- Build output directory: dist
- Root directory: repository root; Node.js version 22 (NODE_VERSION=22 if needed).
- No secrets, databases, or API keys required for the static site. For Pages, use build command npm run build and output dist; or leave the command blank and choose public.
- The deployed URL is assigned by Cloudflare after successful deployment; the repo does not create an account or Pages project itself.

## Cloudflare Workers (alternative)
The connected Cloudflare Worker is named actuarylab. The root wrangler.jsonc publishes public/ directly, so the optional build command is not required. Set deploy command npm run deploy (or npx wrangler deploy), production branch main, root directory repository root. Enable workers.dev and Preview URLs in Settings > Domains & Routes; both are explicitly enabled in Wrangler. The production URL is https://actuarylab.<account-subdomain>.workers.dev — read the actual subdomain from Cloudflare, do not guess. Check /version.json on the deployed host. If the existing Worker name differs, match the configuration to that name. See docs/CLOUDFLARE.md.

## Workflow
1. Review portfolio and tasks.
2. Filter 10,000 synthetic policy records and linked claims over accident years 2022–2026; export CSV and run integrity checks.
3. Choose frequency/severity trends and expenses, calculate indicated premium, save assumptions and results.
4. Estimate IBNR using a cumulative reported incurred triangle and volume-weighted Chain Ladder; add reported outstanding.
5. Simulate 2027 month by month. Initial assumptions and selected premium/exposure are locked at start. Actual claim frequency/severity are generated separately from the user's forecasts.
6. Write a report tied to a saved model; export workspace JSON.

## Limitations and next steps
- The app is dependency-free vanilla ES modules with responsive Thai UI. Local browser storage, no login or shared database; exported JSON is for backup/inspection, not yet importable. Data is generated deterministically in browser.
- Exposure is fractional policy-year; at most one historical claim per policy; only reported claims as of valuation are visible. Historical generator is intentionally simplified, not a calibrated model. The reserve triangle does not model case estimate revisions or tail factors. Reported frequency is not ultimate.
- Simulation does not model customer response to premium, multiple products, taxes, reinsurance or capital. Expense and exposure are user-controlled assumptions. The random claims process is independent of the user's frequency and severity forecast. Task grading checks numeric answers and report submission, not qualitative reasoning.
- Roadmap: D1 and authentication; advanced reserving; multiple years, portfolio response and capital; restore workspace backup; broader browser coverage.


## v0.2.0 — Data quality and Monte Carlo
- Data Quality Lab: separate sandbox, editable CSV and file uploads, deliberately dirty training dataset, validation of schema, missing/invalid values, duplicates, referential integrity, valuation dates and amounts. Supports up to 20,000 records and 2 MB per file (parser also limits character count). Extra columns are ignored; IDs must be ASCII identifiers. Corrected data stays in session memory and may be exported or explicitly applied to pricing.
- Required policies columns: id,year,exposure,premium. Required claims: id,policy,year,reportYear,amount,paid. Claims may contain only the header for a zero-claim portfolio.
- Monte Carlo: compound Poisson–Gamma annual loss; independent claim count and severities, fixed premium and expenses; 100–10,000 replications per scenario, seed, severity coefficient of variation, frequency/severity stress. Output: expected losses, profit distribution, loss probability, VaR and empirical upper-tail ES. Results can be exported, not stored permanently. These are simplified simulation statistics, not regulatory capital requirements.
- Browser-only; no Cloudflare secrets or D1 yet. Data import does not change original portfolio. Applying imported aggregates changes only Pricing assumptions. Simulation is conditional on assumptions rather than calibrated from actual insurance data.

## v0.3.0 — Actuarial modeling
- Poisson log-link frequency GLM with log-exposure offset, Gamma log-link severity GLM for positive claims. Fisher scoring with backtracking, L2 ridge (intercept excluded). Configurable factors, year effect, penalty and target year. Categorical base: age 25–59, car age 0–9, outside Bangkok, sedan, accident year 2024.
- Train 2022–24, holdout 2025, forecast using 2026 risk mix. No 2026 claim data enters model training or evaluation. All claims in 2025 are observable by year-end 2026 under the synthetic generator.
- Compare holdout mean Poisson/Gamma deviance against intercept-only training benchmarks; review actual/expected, calibration and segment relativities. Export coefficients, diagnostics and policy predictions. Apply exposure-weighted frequency and claim-weighted severity to Pricing, resetting frequency/severity trends to avoid double counting.
- GLMs are educational, not actuarially certified. Only one holdout, no parameter confidence intervals, no external covariates or actual experience. A 2026–2030 target extrapolates year effect if selected. Only 2027 model results can be applied to the Pricing scenario.

- CI includes Chromium browser smoke tests on desktop and mobile, covering all views and key workflows. Playwright is installed only in CI; production assets remain dependency-free.

## v0.4.0 — Cloudflare deployment and advanced reserving
- Source static assets deploy without relying on an optional build step. Enable Workers development and preview routes; provide public/version.json, pinned Wrangler deployment script, dry-run CI and downloadable static-site CI artifact. This does not provision or modify account-level Cloudflare settings.
- Compare Chain Ladder with Bornhuetter–Ferguson using an independently selected expected ultimate loss ratio and earned premium, optional tail factor, and IBNR-only stress. Includes per-year development, ultimate/IBNR and export. Original no-tail Chain Ladder exercise remains unchanged.
