import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import {
  extractEntityFromIssueSummary,
  runFullRegulatoryScan,
} from '../services/regulatoryApis';

const WATCHLIST_KEY = 'reguradar:watchlist:v1';

const DEFAULT_WATCHLIST = [
  { id: 'mdt', entity: 'Medtronic', ticker: 'MDT', sector: 'MedTech Devices' },
  { id: 'pfe', entity: 'Pfizer', ticker: 'PFE', sector: 'Biopharma' },
  { id: 'dxcm', entity: 'Dexcom', ticker: 'DXCM', sector: 'CGM / Diagnostics' },
];

const resolver = new Resolver();

resolver.define('getIssueContextAndScan', async ({ context, payload }) => {
  const issueKey = context?.extension?.issue?.key || '';
  let issueSummary = '';

  if (issueKey) {
    try {
      const res = await api
        .asUser()
        .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,issuetype,priority`);
      if (res.ok) {
        const issueData = await res.json();
        issueSummary = issueData?.fields?.summary || '';
      }
    } catch (_err) {
      // Fallback cleanly if summary cannot be read
    }
  }

  const query =
    String(payload?.query || '').trim() || extractEntityFromIssueSummary(issueSummary);
  const ticker = String(payload?.ticker || '').trim();
  const scan = await runFullRegulatoryScan(query, ticker);

  return {
    issueKey,
    issueSummary,
    scan,
  };
});

resolver.define('postDossierComment', async ({ context, payload }) => {
  const issueKey = context?.extension?.issue?.key || payload?.issueKey;
  const scan = payload?.scan;
  if (!issueKey || !scan) {
    return { ok: false, error: 'Missing issueKey or scan payload.' };
  }

  const topRecalls = (scan.fda?.recalls || [])
    .slice(0, 3)
    .map((r) => `• [${r.classification}] ${r.recallNumber} (${r.reportDate}): ${r.recallingFirm} — ${r.reason}`)
    .join('\n') || '• No recent recalls found.';

  const topTrials = (scan.trials?.studies || [])
    .slice(0, 3)
    .map((t) => `• ${t.nctId} [${t.status} | ${t.phases}] — ${t.title}`)
    .join('\n') || '• No clinical trials matched.';

  const topFilings = (scan.sec?.filings || [])
    .slice(0, 4)
    .map((f) => `• Form ${f.form} (${f.filingDate}) — Accession ${f.accessionNumber}`)
    .join('\n') || '• No US SEC EDGAR filings matched.';

  const adfBody = {
    body: {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'heading',
          attrs: { level: 3 },
          content: [
            {
              type: 'text',
              text: `ReguRadar Compliance Dossier — ${scan.entity} (Risk Score: ${scan.risk?.score ?? 0}/100 · ${scan.risk?.level || 'LOW'})`,
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `Signals: ${(scan.risk?.signals || []).join(' | ')}`,
            },
          ],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: `openFDA Recalls:\n${topRecalls}` }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: `ClinicalTrials.gov v2:\n${topTrials}` }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: `SEC EDGAR Filings:\n${topFilings}` }],
        },
      ],
    },
  };

  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(adfBody),
    });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: `Jira comment failed (${res.status}): ${errText.slice(0, 180)}` };
  }

  return { ok: true, issueKey };
});

resolver.define('getWatchlist', async () => {
  try {
    const saved = await kvs.get(WATCHLIST_KEY);
    if (Array.isArray(saved) && saved.length > 0) {
      return { items: saved };
    }
  } catch (_err) {
    // Use default seed
  }
  return { items: DEFAULT_WATCHLIST };
});

resolver.define('addWatchlistItem', async ({ payload }) => {
  const entity = String(payload?.entity || '').trim();
  const ticker = String(payload?.ticker || '').trim().toUpperCase();
  const sector = String(payload?.sector || 'Life Sciences / Compliance').trim();
  if (!entity) return { ok: false, error: 'Entity name is required.' };

  let current = DEFAULT_WATCHLIST;
  try {
    const saved = await kvs.get(WATCHLIST_KEY);
    if (Array.isArray(saved) && saved.length > 0) current = saved;
  } catch (_err) {}

  const id = `${entity.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;
  const next = [{ id, entity, ticker, sector }, ...current].slice(0, 20);
  await kvs.set(WATCHLIST_KEY, next);
  return { ok: true, items: next };
});

resolver.define('removeWatchlistItem', async ({ payload }) => {
  const id = String(payload?.id || '');
  let current = DEFAULT_WATCHLIST;
  try {
    const saved = await kvs.get(WATCHLIST_KEY);
    if (Array.isArray(saved) && saved.length > 0) current = saved;
  } catch (_err) {}

  const next = current.filter((item) => item.id !== id);
  await kvs.set(WATCHLIST_KEY, next);
  return { ok: true, items: next };
});

resolver.define('runGlobalScan', async ({ payload }) => {
  const entity = String(payload?.entity || '').trim() || 'Medtronic';
  const ticker = String(payload?.ticker || '').trim();
  return runFullRegulatoryScan(entity, ticker);
});

resolver.define('listJiraProjects', async () => {
  try {
    const res = await api
      .asUser()
      .requestJira(route`/rest/api/3/project/search?maxResults=25`);
    if (!res.ok) return { projects: [] };
    const data = await res.json();
    const projects = (data?.values || []).map((p) => ({ key: p.key, name: p.name }));
    return { projects };
  } catch (_err) {
    return { projects: [] };
  }
});

resolver.define('createCapaIssue', async ({ payload }) => {
  const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
  const summary = String(payload?.summary || '').trim();
  const details = String(payload?.details || '').trim();
  if (!projectKey || !summary) {
    return { ok: false, error: 'Project key and summary are required.' };
  }

  const body = {
    fields: {
      project: { key: projectKey },
      summary,
      issuetype: { name: 'Task' },
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: details || 'Generated by ReguRadar Compliance Hub.' }],
          },
        ],
      },
    },
  };

  const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: `Create issue failed (${res.status}): ${errText.slice(0, 180)}` };
  }
  const created = await res.json();
  return { ok: true, issueKey: created.key };
});

export const handler = resolver.getDefinitions();
