---
name: reguradar-atlassian-mcp
description: >-
  Use when the user asks an AI coding or compliance agent connected to the
  Atlassian MCP Server to check openFDA drug/device recalls and 510(k)
  clearances, query ClinicalTrials.gov v2 pharma pipelines, inspect SEC EDGAR
  10-K/10-Q/8-K/Form 4 filings, compute a Regulatory Risk Score, or log a
  Jira CAPA compliance ticket via the ReguRadar Forge rovo:mcp tools.
license: MIT
metadata:
  author: JP Craft Apps (Fuurinkazan Co., Ltd.)
  version: "1.0.0"
  platform: Atlassian Forge (rovo:mcp + rovo:agent)
---

# ReguRadar Atlassian MCP Compliance Skill

Use this skill with any MCP-compatible AI agent (Claude Code, Cursor, Codex, or Atlassian Rovo Studio) connected to an Atlassian Cloud site running **ReguRadar Compliance Hub** (`rovo:mcp` tag: `regrdr`).

## Exposed Atlassian MCP Tools (`rovo:mcp`)

1. **`check-fda-recalls`**: Queries official openFDA Drug Enforcement, Device Enforcement, and Device 510(k) endpoints.
2. **`search-clinical-trials`**: Queries official ClinicalTrials.gov v2 studies by sponsor, condition, drug, or NCT ID.
3. **`fetch-sec-filings`**: Retrieves SEC EDGAR 10-K, 10-Q, 8-K, and Form 4 filings by US ticker or company name.
4. **`run-full-regulatory-scan`**: Executes all 3 official government APIs in parallel and returns a deterministic `0–100` Regulatory Risk Score (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
5. **`create-compliance-ticket`**: Creates a structured Jira CAPA / Regulatory Review issue with primary-source citations.

## Standard Compliance Audit Workflow

1. Run `run-full-regulatory-scan` with the target supplier, drug, medical device, or public issuer (`entity` + optional `ticker`).
2. Review the returned `risk.score`, `risk.level`, and `risk.signals`.
3. If `risk.level` is `HIGH` or `CRITICAL` (e.g., FDA Class I recalls, suspended Phase 3 trials, or clustered Form 8-K disclosures), ask the user for confirmation and target `projectKey`, then call `create-compliance-ticket` with verbatim FDA recall numbers, NCT IDs, and SEC accession numbers.
4. Never fabricate regulatory IDs, recall classifications, or filing dates—always cite exact values from tool output.
