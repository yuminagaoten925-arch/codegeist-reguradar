import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [queryInput, setQueryInput] = useState('');
  const [tickerInput, setTickerInput] = useState('');
  const [issueKey, setIssueKey] = useState('');
  const [scan, setScan] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const runScan = async (customQuery = '', customTicker = '') => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await invoke('getIssueContextAndScan', {
        query: customQuery,
        ticker: customTicker,
      });
      setIssueKey(res.issueKey || '');
      setScan(res.scan);
      if (!customQuery && res.scan?.entity) {
        setQueryInput(res.scan.entity);
      }
      if (!customTicker && res.scan?.sec?.matchedCompany?.ticker) {
        setTickerInput(res.scan.sec.matchedCompany.ticker);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to run regulatory scan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runScan();
  }, []);

  const handlePostComment = async () => {
    if (!scan) return;
    setPosting(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await invoke('postDossierComment', { issueKey, scan });
      if (res.ok) {
        setStatusMsg(`Compliance dossier attached as a comment on ${res.issueKey}.`);
      } else {
        setErrorMsg(res.error || 'Could not post comment.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to attach dossier comment.');
    } finally {
      setPosting(false);
    }
  };

  const risk = scan?.risk || { score: 0, level: 'LOW', appearance: 'success', signals: [] };
  const recalls = scan?.fda?.recalls || [];
  const clearances = scan?.fda?.clearances510k || [];
  const studies = scan?.trials?.studies || [];
  const filings = scan?.sec?.filings || [];

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center">
        <Inline space="space.100" alignBlock="center">
          <Heading as="h3">ReguRadar Live Compliance Intel</Heading>
          {!loading && (
            <Lozenge appearance={risk.appearance} isBold>
              {risk.level} · {risk.score}/100
            </Lozenge>
          )}
        </Inline>
        <Button
          appearance="primary"
          onClick={handlePostComment}
          isDisabled={loading || posting || !scan}
        >
          {posting ? 'Attaching...' : 'Attach Dossier to Issue'}
        </Button>
      </Inline>

      <Inline space="space.100" alignBlock="end">
        <Box xcss={{ flexGrow: 1 }}>
          <Textfield
            name="entityQuery"
            placeholder="Company, drug, or device (e.g. Medtronic, Pfizer)"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
          />
        </Box>
        <Box xcss={{ width: '110px' }}>
          <Textfield
            name="tickerQuery"
            placeholder="Ticker (MDT)"
            value={tickerInput}
            onChange={(e) => setTickerInput(e.target.value)}
          />
        </Box>
        <Button onClick={() => runScan(queryInput, tickerInput)} isDisabled={loading}>
          Re-Scan Live APIs
        </Button>
      </Inline>

      {statusMsg && (
        <SectionMessage appearance="confirmation">
          <Text>{statusMsg}</Text>
        </SectionMessage>
      )}
      {errorMsg && (
        <SectionMessage appearance="error">
          <Text>{errorMsg}</Text>
        </SectionMessage>
      )}

      {loading ? (
        <Inline space="space.100" alignBlock="center">
          <Spinner size="medium" />
          <Text>Querying official openFDA, ClinicalTrials.gov v2 & SEC EDGAR APIs...</Text>
        </Inline>
      ) : (
        <Stack space="space.150">
          <SectionMessage
            appearance={
              risk.level === 'CRITICAL'
                ? 'error'
                : risk.level === 'HIGH'
                ? 'warning'
                : 'information'
            }
            title={`Entity: ${scan?.entity || 'N/A'} — Regulatory Risk Signals`}
          >
            <Stack space="space.050">
              {(risk.signals || []).map((sig, idx) => (
                <Text key={idx}>• {sig}</Text>
              ))}
            </Stack>
          </SectionMessage>

          <Tabs id="reguradar-panel-tabs">
            <TabList>
              <Tab>
                FDA Recalls & 510(k) <Badge>{recalls.length + clearances.length}</Badge>
              </Tab>
              <Tab>
                ClinicalTrials.gov <Badge>{studies.length}</Badge>
              </Tab>
              <Tab>
                SEC EDGAR <Badge>{filings.length}</Badge>
              </Tab>
            </TabList>

            <TabPanel>
              <Stack space="space.150">
                <Heading as="h4">Recent FDA Enforcement Recalls ({recalls.length})</Heading>
                {recalls.length === 0 ? (
                  <Text>No openFDA recall records matched &quot;{scan?.entity}&quot;.</Text>
                ) : (
                  recalls.slice(0, 5).map((r, i) => (
                    <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                      <Stack space="space.050">
                        <Inline space="space.100" alignBlock="center">
                          <Lozenge
                            appearance={
                              r.classification === 'Class I'
                                ? 'removed'
                                : r.classification === 'Class II'
                                ? 'moved'
                                : 'default'
                            }
                          >
                            {r.classification}
                          </Lozenge>
                          <Text>
                            {r.category} · {r.recallNumber} · {r.reportDate}
                          </Text>
                        </Inline>
                        <Text>{r.recallingFirm} — {r.reason}</Text>
                        <Link href={r.url} openNewTab>
                          View Official FDA Record
                        </Link>
                      </Stack>
                    </Box>
                  ))
                )}

                <Heading as="h4">FDA 510(k) Medical Device Clearances ({clearances.length})</Heading>
                {clearances.length === 0 ? (
                  <Text>No recent 510(k) device clearances matched.</Text>
                ) : (
                  clearances.slice(0, 4).map((k, i) => (
                    <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                      <Stack space="space.050">
                        <Inline space="space.100" alignBlock="center">
                          <Lozenge appearance="success">{k.kNumber}</Lozenge>
                          <Text>{k.decisionDate} · {k.applicant}</Text>
                        </Inline>
                        <Text>{k.deviceName} ({k.decisionDescription})</Text>
                        <Link href={k.url} openNewTab>
                          View FDA 510(k) Summary
                        </Link>
                      </Stack>
                    </Box>
                  ))
                )}
              </Stack>
            </TabPanel>

            <TabPanel>
              <Stack space="space.100">
                <Text>
                  Total matching studies on ClinicalTrials.gov v2: {scan?.trials?.totalCount ?? 0}
                </Text>
                {studies.length === 0 ? (
                  <Text>No ClinicalTrials.gov v2 studies matched &quot;{scan?.entity}&quot;.</Text>
                ) : (
                  studies.map((s, i) => (
                    <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                      <Stack space="space.050">
                        <Inline space="space.100" alignBlock="center">
                          <Lozenge appearance="inprogress">{s.nctId}</Lozenge>
                          <Lozenge appearance="default">{s.status}</Lozenge>
                          <Text>{s.phases}</Text>
                        </Inline>
                        <Text>{s.title}</Text>
                        <Text>
                          Sponsor: {s.sponsor} · Primary Completion: {s.primaryCompletionDate}
                        </Text>
                        <Link href={s.url} openNewTab>
                          Open ClinicalTrials.gov Study
                        </Link>
                      </Stack>
                    </Box>
                  ))
                )}
              </Stack>
            </TabPanel>

            <TabPanel>
              <Stack space="space.100">
                {scan?.sec?.matchedCompany ? (
                  <Text>
                    Matched Issuer: {scan.sec.matchedCompany.name} ({scan.sec.matchedCompany.ticker}) · CIK {scan.sec.matchedCompany.cik}
                  </Text>
                ) : (
                  <Text>{scan?.sec?.note || 'No US public issuer matched.'}</Text>
                )}
                {filings.map((f, i) => (
                  <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                    <Inline spread="space-between" alignBlock="center">
                      <Inline space="space.100" alignBlock="center">
                        <Lozenge appearance={f.form === '8-K' ? 'moved' : 'new'}>
                          Form {f.form}
                        </Lozenge>
                        <Text>
                          Filed {f.filingDate} · {f.accessionNumber}
                        </Text>
                      </Inline>
                      <Link href={f.url} openNewTab>
                        SEC Filing
                      </Link>
                    </Inline>
                  </Box>
                ))}
              </Stack>
            </TabPanel>
          </Tabs>
        </Stack>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
