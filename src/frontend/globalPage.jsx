import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const GlobalApp = () => {
  const [watchlist, setWatchlist] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [newEntity, setNewEntity] = useState('');
  const [newTicker, setNewTicker] = useState('');
  const [newSector, setNewSector] = useState('');
  const [activeScan, setActiveScan] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [banner, setBanner] = useState(null);

  const loadInitial = async () => {
    const [wlRes, projRes] = await Promise.all([
      invoke('getWatchlist'),
      invoke('listJiraProjects'),
    ]);
    const items = wlRes?.items || [];
    setWatchlist(items);
    const projs = projRes?.projects || [];
    setProjects(projs);
    if (projs.length > 0) setSelectedProject(projs[0].key);
    if (items.length > 0) {
      handleScan(items[0].entity, items[0].ticker);
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  const handleScan = async (entity, ticker = '') => {
    setScanning(true);
    setBanner(null);
    try {
      const scan = await invoke('runGlobalScan', { entity, ticker });
      setActiveScan(scan);
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Scan failed.' });
    } finally {
      setScanning(false);
    }
  };

  const handleAddWatch = async () => {
    if (!newEntity.trim()) return;
    const res = await invoke('addWatchlistItem', {
      entity: newEntity,
      ticker: newTicker,
      sector: newSector || 'Life Sciences / Compliance',
    });
    if (res?.ok) {
      setWatchlist(res.items);
      handleScan(newEntity, newTicker);
      setNewEntity('');
      setNewTicker('');
      setNewSector('');
    }
  };

  const handleRemoveWatch = async (id) => {
    const res = await invoke('removeWatchlistItem', { id });
    if (res?.ok) setWatchlist(res.items);
  };

  const handleCreateCapa = async () => {
    if (!activeScan || !selectedProject) return;
    setCreatingTicket(true);
    setBanner(null);
    try {
      const details = [
        `Entity: ${activeScan.entity}`,
        `Regulatory Risk Score: ${activeScan.risk?.score}/100 (${activeScan.risk?.level})`,
        `Signals: ${(activeScan.risk?.signals || []).join(' | ')}`,
        `FDA Recalls: ${(activeScan.fda?.recalls || []).length}, 510(k): ${(activeScan.fda?.clearances510k || []).length}`,
        `ClinicalTrials.gov Matches: ${activeScan.trials?.totalCount ?? 0}`,
        `SEC Filings Fetched: ${(activeScan.sec?.filings || []).length}`,
      ].join('\n');

      const res = await invoke('createCapaIssue', {
        projectKey: selectedProject,
        summary: `[ReguRadar ${activeScan.risk?.level}] Compliance & Supplier Risk Review: ${activeScan.entity}`,
        details,
      });
      if (res?.ok) {
        setBanner({
          type: 'confirmation',
          text: `Created Jira CAPA issue ${res.issueKey} in project ${selectedProject}.`,
        });
      } else {
        setBanner({ type: 'error', text: res?.error || 'Could not create Jira issue.' });
      }
    } finally {
      setCreatingTicket(false);
    }
  };

  return (
    <Box padding="space.300">
      <Stack space="space.300">
        <Stack space="space.050">
          <Heading as="h1">ReguRadar — Clinical, FDA & SEC Compliance Hub</Heading>
          <Text>
            Live zero-key regulatory intelligence powered by official openFDA, ClinicalTrials.gov v2,
            and SEC EDGAR APIs. Also accessible via Rovo Agent & Atlassian MCP (`rovo:mcp`).
          </Text>
        </Stack>

        {banner && (
          <SectionMessage appearance={banner.type}>
            <Text>{banner.text}</Text>
          </SectionMessage>
        )}

        <Box padding="space.200" backgroundColor="elevation.surface.raised">
          <Stack space="space.150">
            <Heading as="h3">Monitored Supplier / Drug / Public-Issuer Watchlist</Heading>
            <Inline space="space.100" alignBlock="end">
              <Textfield
                name="watchEntity"
                placeholder="Company or Drug (e.g. Abbott)"
                value={newEntity}
                onChange={(e) => setNewEntity(e.target.value)}
              />
              <Textfield
                name="watchTicker"
                placeholder="US Ticker (ABT)"
                value={newTicker}
                onChange={(e) => setNewTicker(e.target.value)}
              />
              <Textfield
                name="watchSector"
                placeholder="Sector (MedTech)"
                value={newSector}
                onChange={(e) => setNewSector(e.target.value)}
              />
              <Button appearance="primary" onClick={handleAddWatch}>
                Add & Scan
              </Button>
            </Inline>

            <Stack space="space.100">
              {watchlist.map((item) => (
                <Box key={item.id} padding="space.100" backgroundColor="elevation.surface.sunken">
                  <Inline spread="space-between" alignBlock="center">
                    <Inline space="space.100" alignBlock="center">
                      <Text>{item.entity}</Text>
                      {item.ticker && <Lozenge appearance="inprogress">{item.ticker}</Lozenge>}
                      <Lozenge appearance="default">{item.sector}</Lozenge>
                    </Inline>
                    <Inline space="space.100">
                      <Button
                        appearance="subtle"
                        onClick={() => handleScan(item.entity, item.ticker)}
                      >
                        Scan Live
                      </Button>
                      <Button appearance="subtle" onClick={() => handleRemoveWatch(item.id)}>
                        Remove
                      </Button>
                    </Inline>
                  </Inline>
                </Box>
              ))}
            </Stack>
          </Stack>
        </Box>

        <Box padding="space.200" backgroundColor="elevation.surface.raised">
          <Stack space="space.150">
            <Inline spread="space-between" alignBlock="center">
              <Inline space="space.100" alignBlock="center">
                <Heading as="h3">
                  Live Scan Report {activeScan ? `— ${activeScan.entity}` : ''}
                </Heading>
                {activeScan?.risk && (
                  <Lozenge appearance={activeScan.risk.appearance} isBold>
                    {activeScan.risk.level} · {activeScan.risk.score}/100
                  </Lozenge>
                )}
              </Inline>

              {projects.length > 0 && (
                <Inline space="space.100" alignBlock="center">
                  <Select
                    options={projects.map((p) => ({ label: `${p.key} (${p.name})`, value: p.key }))}
                    value={
                      selectedProject
                        ? { label: selectedProject, value: selectedProject }
                        : undefined
                    }
                    onChange={(opt) => setSelectedProject(opt?.value || '')}
                  />
                  <Button
                    appearance="primary"
                    onClick={handleCreateCapa}
                    isDisabled={scanning || creatingTicket || !activeScan}
                  >
                    {creatingTicket ? 'Creating...' : 'Create CAPA Ticket'}
                  </Button>
                </Inline>
              )}
            </Inline>

            {scanning ? (
              <Inline space="space.100" alignBlock="center">
                <Spinner size="medium" />
                <Text>Fetching live openFDA, ClinicalTrials.gov v2, and SEC EDGAR feeds...</Text>
              </Inline>
            ) : activeScan ? (
              <Stack space="space.150">
                <SectionMessage
                  appearance={
                    activeScan.risk?.level === 'CRITICAL'
                      ? 'error'
                      : activeScan.risk?.level === 'HIGH'
                      ? 'warning'
                      : 'information'
                  }
                  title="Multi-Agency Risk Signals"
                >
                  <Stack space="space.050">
                    {(activeScan.risk?.signals || []).map((s, idx) => (
                      <Text key={idx}>• {s}</Text>
                    ))}
                  </Stack>
                </SectionMessage>

                <Text>
                  openFDA Recalls: {(activeScan.fda?.recalls || []).length} | FDA 510(k) Clearances:{' '}
                  {(activeScan.fda?.clearances510k || []).length} | ClinicalTrials.gov Matches:{' '}
                  {activeScan.trials?.totalCount ?? 0} | SEC EDGAR Filings:{' '}
                  {(activeScan.sec?.filings || []).length}
                </Text>

                {(activeScan.fda?.recalls || []).slice(0, 3).map((r, i) => (
                  <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                    <Inline spread="space-between" alignBlock="center">
                      <Text>
                        [{r.classification}] {r.recallNumber} ({r.reportDate}) — {r.reason}
                      </Text>
                      <Link href={r.url} openNewTab>
                        FDA
                      </Link>
                    </Inline>
                  </Box>
                ))}

                {(activeScan.trials?.studies || []).slice(0, 3).map((t, i) => (
                  <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                    <Inline spread="space-between" alignBlock="center">
                      <Text>
                        {t.nctId} [{t.status} · {t.phases}] — {t.title}
                      </Text>
                      <Link href={t.url} openNewTab>
                        Trial
                      </Link>
                    </Inline>
                  </Box>
                ))}

                {(activeScan.sec?.filings || []).slice(0, 3).map((f, i) => (
                  <Box key={i} padding="space.100" backgroundColor="elevation.surface.sunken">
                    <Inline spread="space-between" alignBlock="center">
                      <Text>
                        SEC Form {f.form} ({f.filingDate}) — {f.accessionNumber}
                      </Text>
                      <Link href={f.url} openNewTab>
                        EDGAR
                      </Link>
                    </Inline>
                  </Box>
                ))}
              </Stack>
            ) : (
              <Text>Select a monitored entity above to run a live multi-agency scan.</Text>
            )}
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <GlobalApp />
  </React.StrictMode>
);
