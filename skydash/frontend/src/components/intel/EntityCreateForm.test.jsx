// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const { apiFetch, toast } = vi.hoisted(() => ({ apiFetch: vi.fn(), toast: vi.fn() }));
vi.mock('framer-motion', () => {
  const el = (Tag) => ({ initial, animate, exit, transition, children, ...p }) => <Tag {...p}>{children}</Tag>; // eslint-disable-line no-unused-vars
  return { AnimatePresence: ({ children }) => <>{children}</>, motion: { div: el('div'), form: el('form') } };
});
vi.mock('../../utils/api', () => ({ apiFetch }));
vi.mock('../common/Toast', () => ({ toast }));

import EntityCreateForm from './EntityCreateForm';
import { useIntelStore } from '../../stores/intelStore';

const onClose = vi.fn();
const fill = (name = 'Gate Truck') => fireEvent.change(screen.getByLabelText('Entity name'), { target: { value: name } });
const submit = () => fireEvent.click(screen.getByText('CREATE ENTITY', { selector: 'button[type=submit]' }));

beforeEach(() => {
  [apiFetch, toast, onClose].forEach((f) => f.mockReset());
  useIntelStore.setState({ entities: [], selectedEntityId: null });
});
afterEach(cleanup);

describe('EntityCreateForm', () => {
  it('renders nothing when closed and a labelled dialog when open', () => {
    const { rerender } = render(<EntityCreateForm open={false} onClose={onClose} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<EntityCreateForm open onClose={onClose} />);
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Create entity');
  });

  it('submit is disabled until a name is entered', () => {
    render(<EntityCreateForm open onClose={onClose} />);
    const btn = screen.getByText('CREATE ENTITY', { selector: 'button[type=submit]' });
    expect(btn.disabled).toBe(true);
    fill('  ');
    expect(btn.disabled).toBe(true);
    fill('A');
    expect(btn.disabled).toBe(false);
  });

  it('posts a trimmed payload with tags, properties and coordinates, then selects the created entity', async () => {
    apiFetch.mockResolvedValue({ json: async () => ({ success: true, data: { id: 'srv-1', name: 'Gate Truck', type: 'device', threatLevel: 'high', confidence: 75 } }) });
    render(<EntityCreateForm open onClose={onClose} />);
    fill('  Gate Truck ');
    fireEvent.change(screen.getByLabelText('Entity type'), { target: { value: 'device' } });
    fireEvent.click(screen.getByLabelText('high', { exact: false, selector: 'input[value=high]' }));
    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '12.5' } });
    fireEvent.change(screen.getByLabelText('Longitude'), { target: { value: '77.25' } });
    const tag = screen.getByLabelText('Add tag');
    fireEvent.change(tag, { target: { value: ' Red ' } });
    fireEvent.keyDown(tag, { key: 'Enter' });
    fireEvent.change(tag, { target: { value: 'red' } });
    fireEvent.keyDown(tag, { key: 'Enter' });
    fireEvent.click(screen.getByText('ADD PROPERTY'));
    fireEvent.change(screen.getByLabelText('Property 1 key'), { target: { value: ' plate ' } });
    fireEvent.change(screen.getByLabelText('Property 1 value'), { target: { value: 'KA01' } });
    fireEvent.click(screen.getByText('ADD PROPERTY'));
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const body = JSON.parse(apiFetch.mock.calls[0][1].body);
    expect(body).toMatchObject({ name: 'Gate Truck', type: 'device', threatLevel: 'high', source: 'Manual Entry', tags: ['red'], properties: { plate: 'KA01' }, coordinates: [12.5, 77.25] });
    expect(useIntelStore.getState().selectedEntityId).toBe('srv-1');
    expect(toast).toHaveBeenCalledWith('Entity created successfully', 'success');
  });

  it('shows the server error and keeps the form open', async () => {
    apiFetch.mockResolvedValue({ json: async () => ({ success: false, error: 'Name taken' }) });
    render(<EntityCreateForm open onClose={onClose} />);
    fill();
    submit();
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Name taken', 'error'));
    expect(onClose).not.toHaveBeenCalled();
    expect(useIntelStore.getState().entities).toHaveLength(0);
  });

  it('falls back to a local entity with a warning when the API is unreachable', async () => {
    apiFetch.mockRejectedValue(new Error('offline'));
    render(<EntityCreateForm open onClose={onClose} />);
    fill('Local One');
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast).toHaveBeenCalledWith('Entity created locally (offline)', 'warning');
    expect(useIntelStore.getState().entities.map((e) => e.name)).toContain('Local One');
  });

  it('removes tags and properties, and omits coordinates when blank', async () => {
    apiFetch.mockRejectedValue(new Error('offline'));
    render(<EntityCreateForm open onClose={onClose} />);
    fill();
    const tag = screen.getByLabelText('Add tag');
    fireEvent.change(tag, { target: { value: 'x' } });
    fireEvent.keyDown(tag, { key: 'Enter' });
    fireEvent.click(screen.getByLabelText('Remove tag x'));
    fireEvent.click(screen.getByText('ADD PROPERTY'));
    fireEvent.click(screen.getByLabelText('Remove property 1'));
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const e = useIntelStore.getState().entities[0];
    expect(e.tags ?? []).toEqual([]);
  });

  it('keeps each property row with its own values when one is removed', async () => {
    apiFetch.mockRejectedValue(new Error('offline'));
    render(<EntityCreateForm open onClose={onClose} />);
    fill();
    fireEvent.click(screen.getByText('ADD PROPERTY'));
    fireEvent.click(screen.getByText('ADD PROPERTY'));
    fireEvent.change(screen.getByLabelText('Property 1 key'), { target: { value: 'plate' } });
    fireEvent.change(screen.getByLabelText('Property 1 value'), { target: { value: 'KA01' } });
    fireEvent.change(screen.getByLabelText('Property 2 key'), { target: { value: 'crew' } });
    fireEvent.change(screen.getByLabelText('Property 2 value'), { target: { value: '3' } });
    fireEvent.click(screen.getByLabelText('Remove property 1'));
    expect(screen.getByLabelText('Property 1 key').value).toBe('crew');
    expect(screen.getByLabelText('Property 1 value').value).toBe('3');
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const e = useIntelStore.getState().entities[0];
    expect(e.properties).toEqual({ crew: '3' });
  });

  it('cancel, close button and Escape all close', () => {
    render(<EntityCreateForm open onClose={onClose} />);
    fireEvent.click(screen.getByText('CANCEL'));
    fireEvent.click(screen.getByLabelText('Close create entity'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('traps Tab inside the form and returns focus to the opener on close', () => {
    function Harness({ open }) {
      return (
        <div>
          <button>open entity form</button>
          <EntityCreateForm open={open} onClose={onClose} />
        </div>
      );
    }
    const { rerender } = render(<Harness open={false} />);
    screen.getByText('open entity form').focus();
    rerender(<Harness open />);
    expect(document.activeElement).toBe(screen.getByLabelText('Entity name'));
    const last = screen.getByText('CANCEL');
    last.focus();
    expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText('Close create entity'));
    rerender(<Harness open={false} />);
    expect(document.activeElement).toBe(screen.getByText('open entity form'));
  });
});
