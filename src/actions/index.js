import api, { route } from '@forge/api';
import {
  fetchFdaRecallsAnd510k,
  fetchClinicalTrials,
  fetchSecFilings,
  runFullRegulatoryScan,
} from '../services/regulatoryApis';

export async function checkFdaHandler(payload) {
  const query = payload?.query || payload?.inputs?.query || '';
  const limit = payload?.limit || payload?.inputs?.limit || 5;
  return fetchFdaRecallsAnd510k(query, limit);
}

export async function searchTrialsHandler(payload) {
  const query = payload?.query || payload?.inputs?.query || '';
  const limit = payload?.limit || payload?.inputs?.limit || 5;
  return fetchClinicalTrials(query, limit);
}

export async function fetchSecHandler(payload) {
  const tickerOrName =
    payload?.tickerOrName || payload?.inputs?.tickerOrName || payload?.query || '';
  const limit = payload?.limit || payload?.inputs?.limit || 8;
  return fetchSecFilings(tickerOrName, limit);
}

export async function fullComplianceScanHandler(payload) {
  const entity = payload?.entity || payload?.inputs?.entity || '';
  const ticker = payload?.ticker || payload?.inputs?.ticker || '';
  return runFullRegulatoryScan(entity, ticker);
}

export async function createCapaTicketHandler(payload) {
  const projectKey = String(payload?.projectKey || payload?.inputs?.projectKey || '')
    .trim()
    .toUpperCase();
  const summary = String(payload?.summary || payload?.inputs?.summary || '').trim();
  const riskLevel = String(payload?.riskLevel || payload?.inputs?.riskLevel || 'MEDIUM')
    .trim()
    .toUpperCase();
  const details = String(payload?.details || payload?.inputs?.details || '').trim();

  if (!projectKey || !summary) {
    return { ok: false, error: 'Both projectKey and summary are required to create a Jira issue.' };
  }

  const body = {
    fields: {
      project: { key: projectKey },
      summary: `[ReguRadar ${riskLevel}] ${summary}`,
      issuetype: { name: 'Task' },
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: `Risk Classification: ${riskLevel}\n\n${details}`,
              },
            ],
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
    return {
      ok: false,
      error: `Jira issue creation failed (${res.status}): ${errText.slice(0, 200)}`,
    };
  }

  const created = await res.json();
  return {
    ok: true,
    issueKey: created.key,
    message: `Created Jira compliance issue ${created.key} in project ${projectKey}.`,
  };
}
