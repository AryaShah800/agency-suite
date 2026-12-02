import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../services/api', () => ({ default: { get: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));
vi.mock('../components/Navbar', () => ({ default: () => <header /> }));
vi.mock('../components/DashboardCharts', () => ({ RevenueChart: () => <div />, PipelineCard: () => <div />, InvoiceStatusCard: () => <div /> }));

import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Dashboard from './Dashboard';
import Clients from './Clients';

const page = (items) => ({ items, page: 0, size: items.length, totalElements: items.length, hasNext: false });
const ownerSummary = {
  scope: 'AGENCY', projectCount: 1, taskCount: 1, tasksDone: 1, clientCount: 1, invoiceCount: 1,
  paidRevenue: 12345, totalBudget: 50000, loggedValue: 0,
  revenueByMonth: [{ month: '2026-11', value: 12345 }],
  pipeline: { LEAD: 1 }, invoicesByStatus: [{ status: 'PAID', count: 1, total: 12345 }],
  recentProjects: [{ id: 1, title: 'Website Redesign', clientName: 'Acme', budget: 50000, deadline: null, tasksDone: 1, taskCount: 1 }],
  awaitingReview: [],
};
const data = {
  '/dashboard/summary': ownerSummary,
  '/clients': page([{ id: 1, companyName: 'Acme Corp', email: 'a@acme.test', dealStage: 'LEAD' }]),
  '/audit-events': { items: [{ id: 1, actor: 'owner', timestamp: '2026-01-01T10:00:00', details: 'Did a thing' }], page: 0, size: 6, totalElements: 1, hasNext: false },
};

const renderPage = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  api.get.mockReset();
  useAuth.mockReturnValue({ user: { name: 'Demo', role: 'OWNER', agencyName: 'Demo Agency' }, logout: vi.fn() });
});
afterEach(() => vi.useRealTimers());

describe('Dashboard loading states', () => {
  it('shows the client budget used from server totals', async () => {
    useAuth.mockReturnValue({ user: { name: 'Client Person', role: 'CLIENT' } });
    const clientSummary = {
      ...ownerSummary, scope: 'CLIENT', totalBudget: 2000, loggedValue: 300, pipeline: null, clientCount: null,
      awaitingReview: [{ id: 9, title: 'Homepage copy', projectId: 1, projectTitle: 'Website Redesign' }],
    };
    api.get.mockImplementation((url) => Promise.resolve({ data: url === '/dashboard/summary' ? clientSummary : null }));
    renderPage(<Dashboard />);

    expect(await screen.findByText('15%')).toBeInTheDocument();
    expect(screen.getByText('₹300 of ₹2,000')).toBeInTheDocument();
    expect(screen.getByText(/1 deliverable needs your review/)).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/audit-events', expect.anything());
  });

  it('shows skeletons, not fake zeros, while loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage(<Dashboard />);
    expect(screen.getByRole('status', { name: /loading project health/i })).toBeInTheDocument();
    expect(screen.queryByText(/₹0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Showing 0 of 0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No activity yet/)).not.toBeInTheDocument();
  });

  it('shows the waking-up note only after 5 seconds', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage(<Dashboard />);
    expect(screen.queryByText(/waking up/i)).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(5100); });
    expect(screen.getByText(/waking up/i)).toBeInTheDocument();
  });

  it('renders real data once loaded and drops the note', async () => {
    api.get.mockImplementation((url) => Promise.resolve({ data: data[url] }));
    renderPage(<Dashboard />);
    expect(await screen.findByText('Website Redesign')).toBeInTheDocument();
    expect(screen.getAllByText(/₹12,345/).length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith('/dashboard/summary');
    expect(screen.getByText('Did a thing')).toBeInTheDocument();
    expect(screen.queryByText(/waking up/i)).not.toBeInTheDocument();
  });

  it('shows an error with retry instead of an empty workspace', async () => {
    api.get.mockRejectedValue(new Error('boom'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderPage(<Dashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load the dashboard/i);
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByText(/No activity yet/)).not.toBeInTheDocument();
  });
});

describe('Clients loading states', () => {
  it('shows skeleton then clients', async () => {
    let resolve;
    api.get.mockReturnValue(new Promise((r) => { resolve = r; }));
    renderPage(<Clients />);
    expect(screen.getAllByRole('status', { name: /loading clients/i }).length).toBeGreaterThan(0);
    await act(async () => { resolve({ data: data['/clients'] }); });
    await waitFor(() => expect(screen.getByText('Acme Corp')).toBeInTheDocument());
    expect(screen.queryByRole('status', { name: /loading clients/i })).not.toBeInTheDocument();
  });

  it('shows an error state on failure', async () => {
    api.get.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderPage(<Clients />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load clients/i);
  });
});
