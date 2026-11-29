// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, act } from '@testing-library/react';

const h = vi.hoisted(() => ({
  downloadFile: vi.fn(), audit: vi.fn(), toast: vi.fn(),
  parseCoT: vi.fn(),
}));
vi.mock('../../utils/exportGenerators', () => ({
  generateGeoJSON: (e) => `geo:${e.map((x) => x.id).join(',')}`,
  generateKML: (e) => `kml:${e.length}`,
  generateCSV: (e) => `csv:${e.length}`,
  generateDossier: (e) => `dossier:${e.name}`,
  generateMissionBrief: (m, es) => `brief:${m.name}:${es.length}`,
  downloadFile: h.downloadFile,
}));
vi.mock('../../utils/cot', () => ({ generateCoT: (e) => `cot:${e.length}`, parseCoT: h.parseCoT }));
vi.mock('../../stores/auditStore', () => ({ audit: h.audit }));
vi.mock('../common/Toast', () => ({ toast: h.toast }));
vi.mock('../views/ReportGenerator', () => ({ default: ({ open }) => <div data-testid="report" data-open={String(open)} /> }));

import ReportExport from './ReportExport';
import { useIntelStore } from '../../stores/intelStore';
import { useMissionStore } from '../../stores/missionStore';
import { useUIStore } from '../../stores/uiStore';

const ents = [{ id: 'a', name: 'Alpha Truck' }, { id: 'b', name: 'Bravo' }];
const addEntity = vi.fn();
const setReportOpen = vi.fn();
const setup = ({ selected = null, active = null } = {}) => {
  useIntelStore.setState({ entities: ents, relationships: [], events: [], selectedEntityId: selected, addEntity });
  useMissionStore.setState({ missions: [{ id: 'm1', name: 'Op Mesa', entityIds: ['a'], notes: [] }], activeMissionId: active });
  useUIStore.setState({ reportOpen: false, setReportOpen });
};

beforeEach(() => { Object.values(h).forEach((f) => f.mockReset()); addEntity.mockReset(); setReportOpen.mockReset(); setup(); });
afterEach(cleanup);

const pill = (name) => screen.getByRole('button', { name });
const dl = () => fireEvent.click(screen.getByText('DOWNLOAD'));

describe('ReportExport', () => {
  it('format pills expose their pressed state', () => {
    render(<ReportExport />);
    expect(pill('GeoJSON').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(pill('KML'));
    expect(pill('KML').getAttribute('aria-pressed')).toBe('true');
    expect(pill('GeoJSON').getAttribute('aria-pressed')).toBe('false');
  });

  it('scope is a labelled radio group and changes what is exported', () => {
    setup({ selected: 'b', active: 'm1' });
    render(<ReportExport />);
    expect(screen.getByRole('radiogroup', { name: 'Export scope' })).toBeTruthy();
    dl();
    expect(h.downloadFile.mock.calls[0][0]).toBe('geo:a,b');
    fireEvent.click(screen.getByLabelText(/Active Mission: Op Mesa/));
    dl();
    expect(h.downloadFile.mock.calls[1][0]).toBe('geo:a');
    fireEvent.click(screen.getByLabelText(/Selected Entity: Bravo/));
    dl();
    expect(h.downloadFile.mock.calls[2][0]).toBe('geo:b');
    expect(h.audit).toHaveBeenLastCalledWith('export', 'export', 'Downloaded GeoJSON (selected)', { missionId: 'm1' });
  });

  it('download uses a timestamped filename and the format mime type', () => {
    render(<ReportExport />);
    fireEvent.click(pill('CSV'));
    dl();
    expect(h.downloadFile).toHaveBeenCalledWith('csv:2', expect.stringMatching(/^skydash-csv-\d{8}-\d{4}\.csv$/), 'text/csv');
  });

  it('dossier needs a selected entity and locks scope', () => {
    render(<ReportExport />);
    fireEvent.click(pill('Dossier'));
    expect(screen.getByText('Select an entity first')).toBeTruthy();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByText('DOWNLOAD').closest('button').disabled).toBe(true);
    expect(screen.getByText('COPY').closest('button').disabled).toBe(true);
    cleanup();
    setup({ selected: 'a' });
    render(<ReportExport />);
    fireEvent.click(pill('Dossier'));
    dl();
    expect(h.downloadFile).toHaveBeenCalledWith('dossier:Alpha Truck', expect.stringMatching(/^skydash-dossier-alpha-truck-\d{8}-\d{4}\.txt$/), 'text/plain');
  });

  it('brief needs an active mission', () => {
    render(<ReportExport />);
    fireEvent.click(pill('Brief'));
    expect(screen.getByText('Set an active mission first')).toBeTruthy();
    expect(screen.getByText('DOWNLOAD').closest('button').disabled).toBe(true);
    cleanup();
    setup({ active: 'm1' });
    render(<ReportExport />);
    fireEvent.click(pill('Brief'));
    dl();
    expect(h.downloadFile).toHaveBeenCalledWith('brief:Op Mesa:1', expect.stringMatching(/^skydash-brief-op-mesa-/), 'text/plain');
  });

  it('shows the content size', () => {
    render(<ReportExport />);
    expect(screen.getByText(/^\d+ B$/)).toBeTruthy();
  });

  it('copy writes to the clipboard, confirms and audits', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ReportExport />);
    await act(async () => { fireEvent.click(screen.getByText('COPY')); });
    expect(writeText).toHaveBeenCalledWith('geo:a,b');
    expect(screen.getByText('COPIED')).toBeTruthy();
    expect(h.audit).toHaveBeenCalledWith('export', 'export', 'Copied GeoJSON to clipboard');
    await act(async () => { vi.advanceTimersByTime(2100); });
    expect(screen.getByText('COPY')).toBeTruthy();
    vi.useRealTimers();
  });

  it('full report opens through the UI store and is audited', () => {
    render(<ReportExport />);
    fireEvent.click(screen.getByText('FULL REPORT'));
    expect(setReportOpen).toHaveBeenCalledWith(true);
    expect(h.audit).toHaveBeenCalledWith('view', 'export', 'Opened full report', { missionId: undefined });
  });

  const importFile = (text) => {
    const input = screen.getByTestId('cot-import-input');
    const file = new File([text], 'x.cot.xml', { type: 'application/xml' });
    file.text = async () => text;
    fireEvent.change(input, { target: { files: [file] } });
  };

  it('imports CoT entities and reports counts including skipped', async () => {
    h.parseCoT.mockReturnValue({ entities: [{ id: 'n1' }, { id: 'n2' }], skipped: 1 });
    render(<ReportExport />);
    importFile('<x/>');
    await waitFor(() => expect(addEntity).toHaveBeenCalledTimes(2));
    expect(h.toast).toHaveBeenCalledWith('Imported 2 CoT entities (1 skipped)', 'success');
  });

  it('warns when nothing is importable and errors on unreadable XML', async () => {
    h.parseCoT.mockReturnValueOnce({ entities: [], skipped: 0 });
    render(<ReportExport />);
    importFile('<x/>');
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith('No importable CoT events found', 'warning'));
    h.parseCoT.mockImplementationOnce(() => { throw new Error('bad'); });
    importFile('nope');
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith('Could not read CoT file: invalid XML', 'error'));
  });
});
