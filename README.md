# ReguRadar — Clinical, FDA & SEC Compliance Intelligence for Jira, Rovo & Atlassian MCP

Built on **Atlassian Forge** (`nodejs24.x`, UI Kit 2 `render: native`, `rovo:agent`, `rovo:mcp`, `@forge/kvs`) for **Atlassian Codegeist 2026** (*Apps for Specialized Industries* + *Best Agents (Rovo)* + *Best App with Atlassian MCP* + *Best Marketplace Published App*).

## Why ReguRadar?
Regulatory Affairs, Quality Assurance (CAPA), Supplier Audit, and Legal/Compliance teams in **Pharma, MedTech, Biotech, and Public-Company FinTech** waste hours manually cross-checking three separate government databases for every Jira ticket.

**ReguRadar brings live, zero-API-key official US government feeds directly inside Jira, Rovo, and Atlassian MCP:**
- **openFDA Official API (`api.fda.gov`)**: Drug & Medical Device Enforcement Recalls (Class I / II / III) + 510(k) clearances.
- **ClinicalTrials.gov v2 API (`clinicaltrials.gov`)**: Live clinical study phases, sponsors, conditions, termination alerts, and NCT IDs.
- **SEC EDGAR Official API (`data.sec.gov`)**: Real-time 10-K, 10-Q, 8-K material event disclosures, and Form 4 insider filings.

## Architecture & Forge Modules
1. **`jira:issuePanel` (`reguradar-issue-panel`)**: Auto-detects the company, drug, device, or US ticker from the Jira issue summary, computes a transparent `0–100` Regulatory Risk Score, renders official government citations in native Forge UI Kit 2 tabs, and posts a formatted Compliance Dossier comment in 1 click.
2. **`jira:globalPage` (`reguradar-command-center`)**: Persistent `@forge/kvs` portfolio watchlist for monitored suppliers/drugs/public issuers with 1-click Jira CAPA issue creation.
3. **`rovo:agent` (`reguradar-compliance-agent`)**: Dedicated Rovo Compliance Officer Agent backed by 5 real executable Forge **`action`** tools (`check-fda-recalls`, `search-clinical-trials`, `fetch-sec-filings`, `run-full-regulatory-scan`, `create-compliance-ticket`).
4. **`rovo:mcp` (`reguradar-mcp`) + Open-Source [`SKILL.md`](./SKILL.md)**: Exposes all 5 compliance tools via Atlassian MCP Server (`app.rovo.tag: regrdr`) so third-party AI agents (Claude Code, Cursor, Codex) can run regulatory scans and open Jira CAPA tickets safely.

## Zero-Config Setup (For Judges & Merchants)
No external API keys or paid subscriptions are required.

- **1-Click Production Forge Install Link (Codegeist 2026 Judges)**: [Install ReguRadar into Jira](https://developer.atlassian.com/console/install/8c4d404a-f34c-4b5a-8e31-314e5a3fa868?signature=AYABeABOLk3HDAuKwwbMtwqVMQkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB2Mfyx1IA25ORSevkDjMJLQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDHYmdpPJ8nvcB80csgIBEIA7oXkVh0HwnoOQUwzseeToTnvF8EQ074IOSBbtK4WtD1kqQu9TAlScUxybk8zEEvhaQHgFVwihiisqXqMAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgG6zc9g6WhVD8puLjgHP5WqAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMh7rL2YvOs09lAfpdAgEQgDvBix8PSDQnjbFwCQX2414oxDXwpynkLaZRWiXdq3tjDf2NVfBnmD3QcqvsPPQfhU4j2o2sJ98imwYv8QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAQTPTp7dVkmcUl9lJQqFR6EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxeGZJgsn%2BjB%2FmvwKYCARCAO%2FwFdWwwyvwPo9xfGq8ElH4c4u7J4EogceV8vojH9bMAFwX9GsC0RPIPi%2FMLD5YKx4DlqqpQZ1GFVaxCAgAAAAAMAAAQAAAAAAAAAAAAAAAAAA2rpVy%2FKxYHSHMOuVbMYVv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIXTbOUBH6A6lFORDIis%2FQfhJBH1nn1HoHf1Tf4Ny%2B8iOh1UCs67IRpcbtMJsy%2FvrWRsfKFGmSSoRI4%2F%2FINsPlXdX8%3D&product=jira)
- After installing into any Jira Cloud site, open any Jira issue (e.g., *"Audit Medtronic MDT supplier recall risk"*) and click **ReguRadar Compliance Intel**, or open **Apps → ReguRadar Compliance Hub**, or mention **ReguRadar Research Assistant** in Rovo Chat.
