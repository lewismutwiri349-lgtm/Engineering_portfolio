# LinkedIn personal-profile sync

Uses LinkedIn's official Posts API; no scraping. Personal-profile reading requires LinkedIn approval for the restricted `r_member_social` permission. Until approval and OAuth consent, the frontend displays a disconnected state.

## Install frontend
From the portfolio repository root:
```bash
python install_linkedin_integration.py
```

## Cloudflare Worker setup
```bash
cd linkedin-sync-worker
npm install -g wrangler
wrangler login
wrangler d1 create linkedin-portfolio
```
Put the returned database ID in `wrangler.toml`, then:
```bash
wrangler d1 migrations apply linkedin-portfolio --remote
wrangler secret put LINKEDIN_CLIENT_ID
wrangler secret put LINKEDIN_CLIENT_SECRET
wrangler secret put TOKEN_ENCRYPTION_KEY
wrangler deploy
```
Set `TOKEN_ENCRYPTION_KEY` to a long random secret. Never commit secrets. Update the Worker vars:
- `LINKEDIN_REDIRECT_URI`: deployed Worker URL plus `/auth/callback`
- `LINKEDIN_MEMBER_URN`: your person URN (`urn:li:person:...`)
- `FRONTEND_ORIGIN`: exact site origin
- `LINKEDIN_VERSION`: currently supported LinkedIn API version

## LinkedIn app
Create/select a LinkedIn Developer app, request the product/approval granting `r_member_social`, and add the Worker callback URL as an authorized redirect URL. Once approval is granted, sign into the owning LinkedIn profile and visit `https://YOUR-WORKER-HOST/auth/start`.

## Connect frontend
Set `window.LINKEDIN_FEED_API` in `assets/js/linkedin-config.js` to the Worker origin, commit and deploy the static website. Worker polls every 30 minutes, deduplicates by post URN, and returns only public posts. The page renders post text using `textContent` and links to the original post. It does not hotlink images.

## Limitations
- No `r_member_social` approval means no automatic personal-profile sync.
- If LinkedIn issues no refresh token, reconnect through `/auth/start` when the access token expires.
- The Worker API version must remain one supported by LinkedIn.
- First import occurs on the next scheduled run (within 30 minutes).
