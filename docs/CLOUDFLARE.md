# Cloudflare deployment / วิธีแก้ไขเมื่อไม่มีลิงก์

## Existing Workers project (recommended)
1. Cloudflare dashboard → Workers & Pages → actuarylab → Settings → Builds.
2. Repository: tanawutmalirum29-ux/ActuaryLab; branch: main; root directory: repository root (blank or /).
3. Build command: leave blank (or npm run build); deploy command: npm run deploy (or npx wrangler deploy). Node.js 22; no secrets are required in repository.
4. Retry the latest production build. Verify the deployment is active. Settings → Domains & Routes → enable workers.dev and Preview URLs. If the account does not yet have a workers.dev subdomain, register one from Workers & Pages overview. The production URL is https://actuarylab.<account-subdomain>.workers.dev. Copy the actual URL from the dashboard.
5. If a preview is not deployed, inspect its Build Details log and preview command. For the current Workers Builds default, use npx wrangler preview. Older version-upload builds may use npx wrangler versions upload; follow the dashboard generation. Ensure preview hosting on workers.dev is enabled. Production can be successful even if PR preview fails.
6. Open /version.json on the actual host; it must return the expected release JSON. Open / and check Thai dashboard.

The repository cannot configure your account-level subdomain, authorize the GitHub integration, set dashboard build commands, or retrieve a private build log. Do not put Cloudflare API tokens in the repository or share them in chat. If a build fails, use the dashboard build log to diagnose the specific error.

## Cloudflare Pages alternative (if the project type is Pages)
Framework None; branch main; root repository root; build command npm run build; output dist. Alternatively no build and output public. A Pages project receives its own pages.dev URL after deploy, which is different from workers.dev. Do not use Workers deploy command for Pages. The root Wrangler file is Workers-specific (no pages_build_output_dir); the Pages dashboard owns settings. GitHub Actions' static-site artifact can also be used for a new Direct Upload Pages project if needed; this does not update an existing Git-integrated project.

References: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ ; https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/ ; https://developers.cloudflare.com/pages/get-started/git-integration/

## Privacy
This public Worker serves the application but is not an approved employer data environment. The workspace processes anonymized input files in browser memory; no account login or data upload is implemented. For confidential information, use an employer-controlled deployment and reviewed release, not this public host.
