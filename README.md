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
No external API keys or paid subscriptions are required. Install the Forge app on any Jira Cloud site, open any Jira issue (e.g., *"Audit Medtronic MDT supplier recall risk"*), and click **ReguRadar Compliance Intel** or open **Apps -> ReguRadar Compliance Hub**.
