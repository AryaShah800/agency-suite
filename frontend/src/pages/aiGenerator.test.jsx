import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../components/Navbar', () => ({ default: () => <header /> }));
vi.mock('../components/ProposalSectionEditor', () => ({
  default: ({ block }) => <section aria-label={block.title}>{block.content}</section>,
}));

import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import AiGenerator from './AiGenerator';

const defaults = { state: 'Maharashtra', isGstRegistered: true, lutDetails: 'LUT/1', legalTemplate: 'Clause one', initialized: true };

beforeEach(() => {
  localStorage.clear();
  vi.mocked(api.get).mockReset().mockResolvedValue({ data: defaults });
  vi.mocked(api.post).mockReset();
  useAuth.mockReturnValue({ user: { role: 'OWNER', agencyName: 'Demo Agency' } });
});

const renderPage = () => render(<MemoryRouter><AiGenerator /></MemoryRouter>);

describe('AiGenerator', () => {
  it('blocks generation until the form is valid', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /generate proposal draft/i }));
    expect(await screen.findByText('Client or company name is required.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('generates sections and shows computed commercials and legal terms', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {
      title: 'FinTech platform proposal',
      sections: [{ heading: 'Objectives', content: 'Ship the platform' }],
      reviewNotes: ['Check GST state'],
    } });
    renderPage();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/agency/proposal-defaults'));
    fireEvent.click(screen.getByRole('button', { name: /fill sample/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate proposal draft/i }));

    expect(await screen.findByRole('region', { name: 'Objectives' })).toHaveTextContent('Ship the platform');
    expect(screen.getByDisplayValue('FinTech platform proposal')).toBeInTheDocument();
    expect(screen.getByText(/IGST @18%/)).toBeInTheDocument();
    expect(screen.getByText('Clause one')).toBeInTheDocument();
    expect(screen.getByText('Check GST state')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/ai/ai-generator', expect.objectContaining({ clientName: 'FinTech Innovations Pvt Ltd' }));
  });
});
