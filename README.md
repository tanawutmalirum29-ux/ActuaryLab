# ActuaryLab v0.1.0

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
- No secrets, databases, or API keys required for v0.1.0.
- The deployed URL is assigned by Cloudflare after successful deployment; the repo does not create an account or Pages project itself.

## Cloudflare Workers (alternative)
Static assets only; wrangler.jsonc included. Set build command npm run build; deploy command npx wrangler deploy; use a new or existing Workers project connected to this repo. Requires account authorization. Do not use both deployment routes unless desired.

## Workflow
1. Review portfolio and tasks.
2. Filter 10,000 synthetic policy records and linked claims over accident years 2022–2026; export CSV and run integrity checks.
3. Choose frequency/severity trends and expenses, calculate indicated premium, save assumptions and results.
4. Estimate IBNR using a cumulative reported incurred triangle and volume-weighted Chain Ladder; add reported outstanding.
5. Simulate 2027 month by month. Initial assumptions and selected premium/exposure are locked at start. Actual claim frequency/severity are generated separately from the user's forecasts.
6. Write a report tied to a saved model; export workspace JSON.

## Limitations and next steps
- First release is dependency-free vanilla ES modules with responsive Thai UI. Local browser storage, no login or shared database; exported JSON is for backup/inspection, not yet importable. Data is generated deterministically in browser.
- Exposure is fractional policy-year; at most one historical claim per policy; only reported claims as of valuation are visible. Historical generator is intentionally simplified, not a calibrated model. The reserve triangle does not model case estimate revisions or tail factors. Reported frequency is not ultimate.
- Simulation does not model customer response to premium, multiple products, taxes, reinsurance or capital. Expense and exposure are user-controlled assumptions. The random claims process is independent of the user's frequency and severity forecast. Task grading checks numeric answers and report submission, not qualitative reasoning.
- Roadmap: CSV import/validation and dirty data exercises; D1 and authentication; GLM Poisson/Gamma; advanced reserving; multiple years, portfolio response, stress testing and capital; restore workspace backup; browser E2E tests.
