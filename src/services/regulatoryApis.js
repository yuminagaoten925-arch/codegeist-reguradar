import { fetch } from '@forge/api';

const SEC_USER_AGENT = 'ReguRadar-Atlassian-Forge/1.0 (compliance@fuurinkazan.jp)';
let cachedSecTickers = null;

function clampLimit(val, fallback = 5, max = 15) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), max);
}

function sanitizeFdaQuery(raw) {
  return String(raw || '')
    .replace(/["'\\()[\]{}:*?~^!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function safeJsonFetch(url, headers = {}) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || 'Network error', data: null };
  }
}

/**
 * Queries official openFDA Drug Enforcement, Device Enforcement, and Device 510(k) APIs.
 * Zero API key required.
 */
export async function fetchFdaRecallsAnd510k(query, limit = 5) {
  const clean = sanitizeFdaQuery(query);
  const max = clampLimit(limit, 5, 10);
  if (!clean) {
    return { query: '', recalls: [], clearances510k: [], classICount: 0, classIICount: 0, error: 'Empty query' };
  }

  const encoded = encodeURIComponent(`"${clean}"`);
  const drugUrl = `https://api.fda.gov/drug/enforcement.json?search=recalling_firm:${encoded}+product_description:${encoded}&sort=report_date:desc&limit=${max}`;
  const deviceUrl = `https://api.fda.gov/device/enforcement.json?search=recalling_firm:${encoded}+product_description:${encoded}&sort=report_date:desc&limit=${max}`;
  const k510Url = `https://api.fda.gov/device/510k.json?search=applicant:${encoded}+device_name:${encoded}&sort=decision_date:desc&limit=${max}`;

  const [drugRes, deviceRes, k510Res] = await Promise.all([
    safeJsonFetch(drugUrl),
    safeJsonFetch(deviceUrl),
    safeJsonFetch(k510Url),
  ]);

  const mapRecall = (item, category) => ({
    category,
    recallNumber: item.recall_number || item.event_id || 'N/A',
    classification: item.classification || 'Unclassified',
    status: item.status || 'Unknown',
    recallingFirm: item.recalling_firm || 'Unknown',
    reportDate: item.report_date || '',
    productDescription: String(item.product_description || '').slice(0, 180),
    reason: String(item.reason_for_recall || '').slice(0, 200),
    url: item.recall_number
      ? `https://www.accessdata.fda.gov/scripts/ires/?Event=${encodeURIComponent(item.event_id || item.recall_number)}`
      : 'https://open.fda.gov/',
  });

  const drugRecalls = (drugRes.data?.results || []).map((r) => mapRecall(r, 'Drug'));
  const deviceRecalls = (deviceRes.data?.results || []).map((r) => mapRecall(r, 'Device'));
  const recalls = [...deviceRecalls, ...drugRecalls]
    .sort((a, b) => String(b.reportDate).localeCompare(String(a.reportDate)))
    .slice(0, max * 2);

  const clearances510k = (k510Res.data?.results || []).map((k) => ({
    kNumber: k.k_number || 'N/A',
    applicant: k.applicant || 'Unknown',
    deviceName: k.device_name || 'Unknown Device',
    decisionDate: k.decision_date || '',
    decisionDescription: k.decision_description || 'Cleared',
    advisoryCommittee: k.advisory_committee_description || '',
    url: k.k_number
      ? `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=${encodeURIComponent(k.k_number)}`
      : 'https://open.fda.gov/',
  }));

  const classICount = recalls.filter((r) => r.classification === 'Class I').length;
  const classIICount = recalls.filter((r) => r.classification === 'Class II').length;

  return {
    query: clean,
    source: 'openFDA Official Government API (api.fda.gov)',
    recalls,
    clearances510k,
    classICount,
    classIICount,
  };
}

/**
 * Queries official ClinicalTrials.gov v2 REST API.
 * Zero API key required.
 */
export async function fetchClinicalTrials(query, limit = 5) {
  const clean = String(query || '').trim();
  const max = clampLimit(limit, 5, 10);
  if (!clean) {
    return { query: '', totalCount: 0, studies: [], error: 'Empty query' };
  }

  const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(clean)}&pageSize=${max}&countTotal=true&sort=LastUpdatePostDate:desc&format=json`;
  const res = await safeJsonFetch(url);

  const studies = (res.data?.studies || []).map((s) => {
    const p = s.protocolSection || {};
    const idMod = p.identificationModule || {};
    const statusMod = p.statusModule || {};
    const designMod = p.designModule || {};
    const sponsorMod = p.sponsorCollaboratorsModule || {};
    const condMod = p.conditionsModule || {};
    const nctId = idMod.nctId || 'N/A';

    return {
      nctId,
      title: idMod.briefTitle || idMod.officialTitle || 'Untitled Study',
      status: statusMod.overallStatus || 'UNKNOWN',
      phases: (designMod.phases || []).join(', ') || 'N/A',
      sponsor: sponsorMod.leadSponsor?.name || 'Unknown Sponsor',
      conditions: (condMod.conditions || []).slice(0, 3).join(', '),
      primaryCompletionDate: statusMod.primaryCompletionDateStruct?.date || 'TBD',
      lastUpdateDate: statusMod.lastUpdatePostDateStruct?.date || '',
      url: nctId !== 'N/A' ? `https://clinicaltrials.gov/study/${nctId}` : 'https://clinicaltrials.gov/',
    };
  });

  const terminatedCount = studies.filter((st) =>
    ['TERMINATED', 'SUSPENDED', 'WITHDRAWN'].includes(String(st.status).toUpperCase())
  ).length;
  const phase3Count = studies.filter((st) => String(st.phases).includes('PHASE3')).length;

  return {
    query: clean,
    source: 'ClinicalTrials.gov v2 Official API (clinicaltrials.gov)',
    totalCount: res.data?.totalCount ?? studies.length,
    terminatedCount,
    phase3Count,
    studies,
  };
}

async function loadSecTickers() {
  if (cachedSecTickers) return cachedSecTickers;
  const res = await safeJsonFetch('https://www.sec.gov/files/company_tickers.json', {
    'User-Agent': SEC_USER_AGENT,
  });
  if (!res.ok || !res.data) return [];
  cachedSecTickers = Object.values(res.data);
  return cachedSecTickers;
}

/**
 * Queries official SEC EDGAR Submissions JSON API for 10-K, 10-Q, 8-K, and Form 4 filings.
 * Zero API key required; sends compliant User-Agent per SEC Fair Access Policy.
 */
export async function fetchSecFilings(tickerOrName, limit = 8) {
  const raw = String(tickerOrName || '').trim();
  const max = clampLimit(limit, 8, 15);
  if (!raw) {
    return { query: '', matchedCompany: null, filings: [], error: 'Empty ticker or company name' };
  }

  const tickers = await loadSecTickers();
  const upper = raw.toUpperCase();

  let match = tickers.find((t) => String(t.ticker || '').toUpperCase() === upper);
  if (!match) {
    const tokens = upper.split(/\s+/).filter((w) => w.length >= 2);
    match = tickers.find((t) => String(t.title || '').toUpperCase().includes(upper));
    if (!match && tokens.length > 0) {
      match = tickers.find((t) => {
        const title = String(t.title || '').toUpperCase();
        return tokens.every((tok) => title.includes(tok));
      });
    }
    if (!match && tokens.length > 0) {
      match = tickers.find((t) => String(t.title || '').toUpperCase().startsWith(tokens[0]));
    }
  }

  if (!match) {
    return {
      query: raw,
      source: 'SEC EDGAR Official API (data.sec.gov)',
      matchedCompany: null,
      filings: [],
      note: `No US public issuer matched "${raw}". Try an exact US ticker (e.g. PFE, MDT, DXCM, JNJ, LLY, NVDA).`,
    };
  }

  const cikPadded = String(match.cik_str).padStart(10, '0');
  const subUrl = `https://data.sec.gov/submissions/CIK${cikPadded}.json`;
  const subRes = await safeJsonFetch(subUrl, { 'User-Agent': SEC_USER_AGENT });
  if (!subRes.ok || !subRes.data?.filings?.recent) {
    return {
      query: raw,
      source: 'SEC EDGAR Official API (data.sec.gov)',
      matchedCompany: { ticker: match.ticker, name: match.title, cik: cikPadded },
      filings: [],
      error: `SEC submissions API returned HTTP ${subRes.status}`,
    };
  }

  const recent = subRes.data.filings.recent;
  const targetForms = new Set(['10-K', '10-Q', '8-K', '4', '6-K', '20-F', 'S-1']);
  const filings = [];
  const cikInt = String(Number(match.cik_str));

  for (let i = 0; i < (recent.form || []).length && filings.length < max; i++) {
    const form = recent.form[i];
    if (!targetForms.has(form)) continue;
    const accession = recent.accessionNumber?.[i] || '';
    const accessionNoDash = accession.replace(/-/g, '');
    const primaryDoc = recent.primaryDocument?.[i] || '';
    filings.push({
      form,
      filingDate: recent.filingDate?.[i] || '',
      reportDate: recent.reportDate?.[i] || '',
      accessionNumber: accession,
      description: recent.primaryDocDescription?.[i] || form,
      url:
        accessionNoDash && primaryDoc
          ? `https://www.sec.gov/Archives/edgar/data/${cikInt}/${accessionNoDash}/${primaryDoc}`
          : `https://www.sec.gov/edgar/browse/?CIK=${cikPadded}`,
    });
  }

  const recent8KCount = filings.filter((f) => f.form === '8-K').length;

  return {
    query: raw,
    source: 'SEC EDGAR Official API (data.sec.gov)',
    matchedCompany: {
      ticker: match.ticker,
      name: subRes.data.name || match.title,
      cik: cikPadded,
      sicDescription: subRes.data.sicDescription || '',
      edgarUrl: `https://www.sec.gov/edgar/browse/?CIK=${cikPadded}`,
    },
    recent8KCount,
    filings,
  };
}

/**
 * Transparent deterministic Regulatory Risk Score (0-100).
 */
export function computeRegulatoryRiskScore({ fda, trials, sec }) {
  let score = 10;
  const signals = [];

  if (fda?.classICount > 0) {
    const pts = Math.min(45, fda.classICount * 25);
    score += pts;
    signals.push(`${fda.classICount} FDA Class I recall(s) detected (+${pts} risk)`);
  }
  if (fda?.classIICount > 0) {
    const pts = Math.min(20, fda.classIICount * 8);
    score += pts;
    signals.push(`${fda.classIICount} FDA Class II recall(s) detected (+${pts} risk)`);
  }
  if ((fda?.clearances510k?.length || 0) > 0) {
    signals.push(`${fda.clearances510k.length} recent FDA 510(k) device clearance(s) verified`);
  }
  if ((trials?.terminatedCount || 0) > 0) {
    const pts = Math.min(20, trials.terminatedCount * 10);
    score += pts;
    signals.push(`${trials.terminatedCount} terminated/suspended clinical trial(s) (+${pts} risk)`);
  }
  if ((trials?.phase3Count || 0) > 0) {
    signals.push(`${trials.phase3Count} active/recent Phase 3 clinical trial(s) tracked`);
  }
  if ((sec?.recent8KCount || 0) >= 3) {
    score += 10;
    signals.push(`${sec.recent8KCount} recent SEC Form 8-K material event disclosures (+10 risk)`);
  }

  score = Math.min(100, Math.max(0, score));
  let level = 'LOW';
  let appearance = 'success';
  if (score >= 70) {
    level = 'CRITICAL';
    appearance = 'removed';
  } else if (score >= 45) {
    level = 'HIGH';
    appearance = 'moved';
  } else if (score >= 25) {
    level = 'MEDIUM';
    appearance = 'inprogress';
  }

  if (signals.length === 0) {
    signals.push('No adverse recalls, terminated trials, or elevated 8-K clusters detected in recent records.');
  }

  return { score, level, appearance, signals };
}

/**
 * Extracts a clean entity/company/product search term from a Jira issue summary.
 */
export function extractEntityFromIssueSummary(summary) {
  const text = String(summary || '').trim();
  if (!text) return 'Pfizer';

  const tickerMatch = text.match(/\b(PFE|MDT|DXCM|JNJ|LLY|ABT|BSX|ISRG|MRNA|BMY|AZN|NVS|NVDA|AAPL|MSFT)\b/i);
  if (tickerMatch) return tickerMatch[1].toUpperCase();

  const knownMatch = text.match(
    /\b(Pfizer|Medtronic|Dexcom|Moderna|Abbott|Stryker|Baxter|Philips|Siemens|Boston Scientific|Johnson & Johnson|Eli Lilly|Novartis|Roche|Sanofi)\b/i
  );
  if (knownMatch) return knownMatch[1];

  const stopWords = new Set([
    'review', 'audit', 'check', 'capa', 'compliance', 'regulatory', 'fda', 'sec',
    'clinical', 'trial', 'supplier', 'vendor', 'risk', 'issue', 'ticket', 'task',
    'update', 'verify', 'monitor', 'urgent', 'for', 'the', 'and', 'with', 'from',
  ]);
  const words = text
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w.toLowerCase()));

  return words.slice(0, 2).join(' ') || 'Medtronic';
}

export async function runFullRegulatoryScan(entity, ticker = '') {
  const target = String(entity || '').trim() || 'Medtronic';
  const secTarget = String(ticker || '').trim() || target;

  const [fda, trials, sec] = await Promise.all([
    fetchFdaRecallsAnd510k(target, 5),
    fetchClinicalTrials(target, 5),
    fetchSecFilings(secTarget, 8),
  ]);

  const risk = computeRegulatoryRiskScore({ fda, trials, sec });

  return {
    scannedAt: new Date().toISOString(),
    entity: target,
    secQuery: secTarget,
    risk,
    fda,
    trials,
    sec,
  };
}
