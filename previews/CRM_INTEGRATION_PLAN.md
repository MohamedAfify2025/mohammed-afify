# EDRAK ERP — Secure website-to-CRM intake plan

## Current implementation state
The V2 preview now has two separate request modes:
- Quote / Demo request.
- New feature suggestion.

The form requires explicit contact consent. The remote intake path is optional and disabled by default. When configured, the browser sends the form to an HTTPS endpoint and a Cloudflare Turnstile token. No Odoo password, API key, or Turnstile secret is embedded in the website.

The Odoo-side integration module is delivered separately in the TEST integration package as `addons/edrak_website_leads`. It is not installed on the user's Odoo server yet.

## Architecture
1. Browser validates required fields and obtains a Turnstile token using the public sitekey.
2. Browser sends a JSON request to `POST /edrak/v1/website-request`.
3. Odoo validates the exact Origin against a configured allowlist.
4. Odoo verifies the Turnstile token server-side with Cloudflare Siteverify.
5. Odoo validates product key, request type, consent, lengths, numbers, email, and request UUID.
6. Odoo creates one `crm.lead` using a fixed allowlisted field mapping, under server-side `sudo()`.
7. A SQL unique constraint on the external UUID prevents duplicate CRM leads for the same request ID, including concurrent retries.

## Odoo addon
- Technical name: `edrak_website_leads`
- Odoo target: 18.0 Community
- Dependency: `crm`
- Route: `/edrak/v1/website-request`
- Disabled until `edrak_website_leads.enabled=1`.
- Environment defaults to `production`; for the local test database it must be explicitly set to `test`.
- Does not create Contacts, send email or WhatsApp, convert leads to opportunities, or mutate LIVE.

Additional CRM fields retain product key/name, request kind, city, business activity, expected users, branches, selected features, feature title/details/priority, consent, source, and external request UUID.

## Known TEST environment
The working notes for this project identify:
- Odoo TEST service: `odoo-test-18.0`
- Database: `edraak2000_test`
- HTTP port: `8071`
- Local endpoint: `http://127.0.0.1:8071/edrak/v1/website-request?db=edraak2000_test`

These values are for local TEST only. They are not a public URL and must not be used from the live GitHub Pages site.

## TEST Turnstile keys
Cloudflare publishes dummy credentials for testing:
- Public test sitekey: `1x00000000000000000000AA`
- Server-side test secret: `1x0000000000000000000000000000000AA`

They are for test environments only. The module explicitly rejects the documented test secret when its environment is set to `production`. Do not copy test keys into LIVE.

## System parameters for TEST
Set these in the Odoo TEST database after the module is installed:

| Parameter | Test value |
|---|---|
| `edrak_website_leads.enabled` | `1` |
| `edrak_website_leads.environment` | `test` |
| `edrak_website_leads.turnstile_secret` | Cloudflare TEST secret above |
| `edrak_website_leads.allowed_origins` | Exact development origins, e.g. `http://localhost:5500,https://mohamedafify2025.github.io` |
| `edrak_website_leads.team_id` | Optional existing TEST CRM team id |
| `edrak_website_leads.user_id` | Optional existing TEST salesperson user id |

For a real production endpoint, configure real Turnstile credentials, set `environment=production`, and set `allowed_hostnames` to the exact hostname returned by Cloudflare. Never use wildcard Origins.

## Local browser test
1. Run the HTML preview from a local HTTP server, not `file://`: `py -m http.server 5500`.
2. Configure the HTML's `LEADS_CONFIG.endpoint` to the local TEST endpoint above and `siteKey` to the public test sitekey.
3. Add `http://localhost:5500` to `allowed_origins` in Odoo TEST.
4. Complete the form and submit. A success response returns an external request UUID.
5. Check CRM in `edraak2000_test`.

A PowerShell reachability test and an explicit TEST Lead creation script are included in the package. The script creates a dummy TEST lead only when invoked with `-Send`.

## Controls and limitations
- The route accepts only the nine known product keys.
- Browser-supplied Odoo model names, record IDs, stage IDs, or arbitrary fields are never accepted.
- Request body is capped at 32 KiB.
- Honeypot is included; Turnstile verification is mandatory.
- Exact Origin allowlist is used for cross-origin browser calls.
- No automatic fuzzy phone/email merge is performed. Idempotency only applies to the same request UUID.
- Add rate limiting at the public reverse proxy / Cloudflare edge before any public launch.
- The local test endpoint is not accessible to public visitors and must never be exposed by opening firewall ports solely for this preview.

## Release gate
Do not install on LIVE, merge the website PR, or enable the public endpoint until:
- the addon passes the local TEST installation and request tests;
- quote, demo, and feature-suggestion flows are verified;
- CAPTCHA failure, duplicate UUID, invalid Origin, and malformed payload tests pass;
- sales confirms CRM ownership/team/stage workflow;
- approved real Odoo screenshots and privacy notice are added;
- the user explicitly approves the production deployment.
