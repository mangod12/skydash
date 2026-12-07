// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const missionState = vi.hoisted(() => ({}));
const intelState = vi.hoisted(() => ({}));
const mapState = vi.hoisted(() => ({}));

vi.mock('framer-motion', () => ({
  motion: { div: ({ children, role, id, ...p }) => <div role={role} id={id} aria-labelledby={p['aria-labelledby']}>{children}</div> },
  AnimatePresence: ({ children }) => <>{children}</>,
}));
vi.mock('../../stores/missionStore', () => ({
  useMissionStore: (sel) => (typeof sel === 'function' ? sel(missionState) : missionState),
}));
vi.mock('../../stores/intelStore', () => ({
  useIntelStore: (sel) => sel(intelState),
}));
vi.mock('../../stores/mapStore', () => ({
  useMapStore: () => mapState,
}));
vi.mock('../intel/EntityCard', () => ({ default: ({ entity }) => <div>{`card:${entity.name}`}</div> }));
vi.mock('./MissionBriefingTab', () => ({ default: () => <div>briefing-tab</div> }));
vi.mock('./DetectionDebriefTab', () => ({ default: () => <div>debrief-tab</div> }));
vi.mock('./MissionReadinessTab', () => ({ default: () => <div>readiness-tab</div> }));

import MissionDetail from './MissionDetail';

const mission = (over = {}) => ({
  id: 'm1', name: 'Alpha', status: 'active', entityIds: ['e1'], notes: [], ...over,
});

beforeEach(() => {
  Object.assign(missionState, {
    addEntityToMission: vi.fn(async () => true),
    removeEntityFromMission: vi.fn(),
    addNote: vi.fn(async () => {}),
    deleteNote: vi.fn(),
    updateMission: vi.fn(),
  });
  Object.assign(intelState, {
    entities: [{ id: 'e1', name: 'Truck', type: 'vehicle' }, { id: 'e2', name: 'Radio', type: 'signal' }],
    events: [],
    selectEntity: vi.fn(),
  });
  Object.assign(mapState, { center: [12.5, 77.25], zoom: 9 });
});
afterEach(cleanup);

describe('MissionDetail', () => {
  it('renders the header and an accessible tablist with the active tab selected', () => {
    render(<MissionDetail mission={mission({ description: 'Recon' })} tab="notes" onTab={() => {}} />);
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('ACTIVE')).toBeTruthy();
    expect(screen.getByText('Recon')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /NOTES/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: /ENTITIES/ }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('mission-tab-notes');
  });

  it('calls onTab when a tab is clicked', () => {
    const onTab = vi.fn();
    render(<MissionDetail mission={mission()} tab="notes" onTab={onTab} />);
    fireEvent.click(screen.getByRole('tab', { name: /TIMELINE/ }));
    expect(onTab).toHaveBeenCalledWith('timeline');
  });

  it('shows a dash for missing dates', () => {
    render(<MissionDetail mission={mission()} tab="notes" onTab={() => {}} />);
    expect(screen.getAllByText(/\u2014/).length).toBe(2);
  });

  it('renders child tabs for readiness, debrief and briefing', () => {
    const { rerender } = render(<MissionDetail mission={mission()} tab="readiness" onTab={() => {}} />);
    expect(screen.getByText('readiness-tab')).toBeTruthy();
    rerender(<MissionDetail mission={mission()} tab="debrief" onTab={() => {}} />);
    expect(screen.getByText('debrief-tab')).toBeTruthy();
    rerender(<MissionDetail mission={mission()} tab="briefing" onTab={() => {}} />);
    expect(screen.getByText('briefing-tab')).toBeTruthy();
  });

  describe('notes tab', () => {
    it('renders a note that has a timestamp without crashing', () => {
      const created_at = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
      render(<MissionDetail mission={mission({ notes: [{ id: 'n1', content: 'Seen at dusk', created_at }] })} tab="notes" onTab={() => {}} />);
      expect(screen.getByText('Seen at dusk')).toBeTruthy();
      expect(screen.getByText(/ago/)).toBeTruthy();
    });

    it('does not crash on an invalid note timestamp', () => {
      render(<MissionDetail mission={mission({ notes: [{ id: 'n1', content: 'Bad time', created_at: 'garbage' }] })} tab="notes" onTab={() => {}} />);
      expect(screen.getByText('Bad time')).toBeTruthy();
    });

    it('shows the empty state', () => {
      render(<MissionDetail mission={mission()} tab="notes" onTab={() => {}} />);
      expect(screen.getByText('NO NOTES YET')).toBeTruthy();
    });

    it('adds a trimmed note on Enter and clears the input', async () => {
      render(<MissionDetail mission={mission()} tab="notes" onTab={() => {}} />);
      const input = screen.getByLabelText('Add analyst note');
      fireEvent.change(input, { target: { value: '  hello  ' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      await waitFor(() => expect(missionState.addNote).toHaveBeenCalledWith('m1', 'hello'));
      await waitFor(() => expect(input.value).toBe(''));
    });

    it('ignores a blank note', () => {
      render(<MissionDetail mission={mission()} tab="notes" onTab={() => {}} />);
      fireEvent.change(screen.getByLabelText('Add analyst note'), { target: { value: '   ' } });
      fireEvent.click(screen.getByText('ADD'));
      expect(missionState.addNote).not.toHaveBeenCalled();
    });

    it('deletes a note', () => {
      render(<MissionDetail mission={mission({ notes: [{ id: 'n9', content: 'x' }] })} tab="notes" onTab={() => {}} />);
      fireEvent.click(screen.getByLabelText('Delete mission note'));
      expect(missionState.deleteNote).toHaveBeenCalledWith('m1', 'n9');
    });
  });

  describe('entities tab', () => {
    it('lists linked entities and removes one', () => {
      render(<MissionDetail mission={mission()} tab="entities" onTab={() => {}} />);
      expect(screen.getByText('1 LINKED ENTITIES')).toBeTruthy();
      expect(screen.getByText('card:Truck')).toBeTruthy();
      fireEvent.click(screen.getByLabelText('Remove Truck from mission'));
      expect(missionState.removeEntityFromMission).toHaveBeenCalledWith('m1', 'e1');
    });

    it('shows the empty state when nothing is linked', () => {
      render(<MissionDetail mission={mission({ entityIds: undefined })} tab="entities" onTab={() => {}} />);
      expect(screen.getByText('NO ENTITIES LINKED')).toBeTruthy();
    });

    it('offers only unlinked entities and closes the picker after a successful add', async () => {
      render(<MissionDetail mission={mission()} tab="entities" onTab={() => {}} />);
      fireEvent.click(screen.getByText('ADD ENTITY'));
      expect(screen.queryByText('Truck', { selector: 'button' })).toBeNull();
      fireEvent.click(screen.getByText('Radio'));
      await waitFor(() => expect(missionState.addEntityToMission).toHaveBeenCalledWith('m1', 'e2'));
      await waitFor(() => expect(screen.queryByText('Radio', { selector: 'button' })).toBeNull());
    });

    it('keeps the picker open when the add fails', async () => {
      missionState.addEntityToMission = vi.fn(async () => false);
      render(<MissionDetail mission={mission()} tab="entities" onTab={() => {}} />);
      fireEvent.click(screen.getByText('ADD ENTITY'));
      fireEvent.click(screen.getByText('Radio'));
      await waitFor(() => expect(missionState.addEntityToMission).toHaveBeenCalled());
      expect(screen.getByText('Radio')).toBeTruthy();
    });
  });

  describe('map tab', () => {
    it('reports when no view is saved', () => {
      render(<MissionDetail mission={mission()} tab="map" onTab={() => {}} />);
      expect(screen.getByText('No map view saved')).toBeTruthy();
    });

    it('shows the saved view', () => {
      render(<MissionDetail mission={mission({ center_lat: 1.5, center_lng: 2.25, zoom_level: 7 })} tab="map" onTab={() => {}} />);
      expect(screen.getByText('1.500000, 2.250000 at zoom 7')).toBeTruthy();
    });

    it('saves the current map view', () => {
      render(<MissionDetail mission={mission()} tab="map" onTab={() => {}} />);
      fireEvent.click(screen.getByText('SAVE CURRENT VIEW'));
      expect(missionState.updateMission).toHaveBeenCalledWith('m1', { center_lat: 12.5, center_lng: 77.25, zoom_level: 9 });
    });
  });

  describe('timeline tab', () => {
    it('shows only linked-entity events, newest first', () => {
      const now = Date.now();
      intelState.events = [
        { id: 'a', entityId: 'e1', time: now - 7200000, description: 'older' },
        { id: 'b', entityId: 'e2', time: now - 1000, description: 'unlinked' },
        { id: 'c', entityId: 'e1', time: now - 3600000, description: 'newer' },
      ];
      render(<MissionDetail mission={mission()} tab="timeline" onTab={() => {}} />);
      expect(screen.getByText('2 EVENTS')).toBeTruthy();
      expect(screen.queryByText('unlinked')).toBeNull();
      const text = document.body.textContent;
      expect(text.indexOf('newer')).toBeLessThan(text.indexOf('older'));
    });

    it('shows the empty state', () => {
      render(<MissionDetail mission={mission()} tab="timeline" onTab={() => {}} />);
      expect(screen.getByText('NO EVENTS FOR LINKED ENTITIES')).toBeTruthy();
    });
  });
});
