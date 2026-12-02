import React, { useState } from 'react';
import { Mail, Phone, UserRound, Trash2, Send } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { usePagedList } from '../hooks/usePagedList';
import { Button, Field, Modal, LoadMore, useFeedback } from '../components/ui';
import { WakingNote, LoadError, CardListSkeleton, useSlowLoading } from '../components/LoadingStates';

const STAGES = [
  { id: 'LEAD', label: 'Lead', accent: 'bg-ink-faint' },
  { id: 'CONTACTED', label: 'Contacted', accent: 'bg-ink-muted' },
  { id: 'PROPOSAL_SENT', label: 'Proposal sent', accent: 'bg-brass' },
  { id: 'WON', label: 'Won', accent: 'bg-forest' },
  { id: 'LOST', label: 'Lost', accent: 'bg-rust' },
];

const EMPTY_CLIENT = { companyName: '', contactPerson: '', email: '', phone: '', gstin: '', dealStage: 'LEAD' };

function ClientCard({ client, inviting, onInvite, onStageChange, onDelete }) {
  return (
    <article className="group relative rounded-lg border border-border bg-surface p-3.5 shadow-card transition-[border-color,box-shadow] duration-150 hover:border-ink/20 hover:shadow-lift">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 font-display text-sm leading-snug font-semibold text-ink">{client.companyName}</h3>
        <button
          type="button"
          onClick={() => onDelete(client)}
          aria-label={`Delete ${client.companyName}`}
          className="-mt-1 -mr-1 rounded-md p-1.5 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 hover:bg-rust-soft hover:text-rust focus-visible:opacity-100 pointer-coarse:opacity-100"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <dl className="mt-2 space-y-1 text-xs text-ink-muted">
        {client.contactPerson && <div className="flex items-center gap-1.5"><UserRound className="size-3 shrink-0" aria-hidden="true" /><dt className="sr-only">Contact</dt><dd className="truncate">{client.contactPerson}</dd></div>}
        <div className="flex items-center gap-1.5"><Mail className="size-3 shrink-0" aria-hidden="true" /><dt className="sr-only">Email</dt><dd className="truncate">{client.email}</dd></div>
        {client.phone && <div className="flex items-center gap-1.5"><Phone className="size-3 shrink-0" aria-hidden="true" /><dt className="sr-only">Phone</dt><dd className="tabular">{client.phone}</dd></div>}
      </dl>
      <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
        <label className="sr-only" htmlFor={`stage-${client.id}`}>Stage for {client.companyName}</label>
        <select
          id={`stage-${client.id}`}
          value={client.dealStage}
          onChange={(e) => onStageChange(client, e.target.value)}
          className="h-7 min-w-0 flex-1 rounded-md border border-border bg-paper px-2 text-xs text-ink hover:border-ink/25"
        >
          {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <button
          type="button"
          onClick={() => onInvite(client)}
          disabled={inviting}
          title="Invite to the client portal"
          className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-md text-brass-dark transition-colors hover:bg-brass-soft disabled:opacity-50"
        >
          <Send className="size-3.5" aria-hidden="true" /><span className="sr-only">{inviting ? 'Sending invitation' : `Invite ${client.companyName} to the client portal`}</span>
        </button>
      </div>
    </article>
  );
}

export default function Clients() {
  const { toast, confirm } = useFeedback();
  const { items: clients, setItems: setClients, total, hasNext, loading, loadingMore, error, reload, loadMore } =
    usePagedList('/clients', { size: 100 });
  const slow = useSlowLoading(loading);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [invitingClientId, setInvitingClientId] = useState(null);
  const [newClient, setNewClient] = useState(EMPTY_CLIENT);
  const set = (key) => (e) => setNewClient((c) => ({ ...c, [key]: e.target.value }));

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/clients', newClient);
      setShowModal(false);
      setNewClient(EMPTY_CLIENT);
      toast(`${newClient.companyName} added.`);
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not create the client.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStageChange = async (client, stage) => {
    const previous = client.dealStage;
    setClients((list) => list.map((c) => (c.id === client.id ? { ...c, dealStage: stage } : c)));
    try {
      await api.patch(`/clients/${client.id}/stage?stage=${stage}`);
    } catch (err) {
      setClients((list) => list.map((c) => (c.id === client.id ? { ...c, dealStage: previous } : c)));
      toast(err.response?.data?.message || 'Could not move the client.', 'error');
    }
  };

  const handleDelete = async (client) => {
    const ok = await confirm({ title: `Delete ${client.companyName}?`, message: 'The client and their contact details are removed. This cannot be undone.', confirmLabel: 'Delete client', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/clients/${client.id}`);
      toast(`${client.companyName} deleted.`);
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete the client.', 'error');
    }
  };

  const handleInvite = async (client) => {
    setInvitingClientId(client.id);
    try {
      await api.post(`/clients/${client.id}/portal-invitation`);
      toast(`Portal invitation sent to ${client.email}.`);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not send the portal invitation.', 'error');
    } finally {
      setInvitingClientId(null);
    }
  };

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-paper">
      <Navbar title="Clients" description="Your pipeline from first contact to signed work" onQuickAction={() => setShowModal(true)} actionLabel="Add client" />

      <main className="flex-1 space-y-4 px-4 py-6 md:px-8">
        <WakingNote show={slow} />
        {error && !loading && <LoadError message="Could not load clients." onRetry={reload} />}

        <div className="-mx-4 overflow-x-auto px-4 pb-2 md:-mx-8 md:px-8">
          <div className="grid min-w-max auto-cols-[minmax(208px,1fr)] grid-flow-col gap-3 xl:min-w-0">
            {STAGES.map((stage) => {
              const stageClients = clients.filter((c) => c.dealStage === stage.id);
              return (
                <section key={stage.id} aria-label={`${stage.label} clients`} className="flex min-w-0 flex-col rounded-lg bg-ink/[0.03] p-2">
                  <header className="flex items-center gap-2 px-1.5 pt-1 pb-2.5">
                    <span className={`size-2 rounded-full ${stage.accent}`} aria-hidden="true" />
                    <h2 className="text-xs font-semibold text-ink">{stage.label}</h2>
                    <span className="ml-auto text-xs text-ink-muted tabular">{loading ? '–' : stageClients.length}</span>
                  </header>
                  <div className="space-y-2">
                    {loading ? <CardListSkeleton rows={2} label="Loading clients" /> : stageClients.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-ink-faint">No clients</p>
                    ) : stageClients.map((client) => (
                      <ClientCard
                        key={client.id}
                        client={client}
                        inviting={invitingClientId === client.id}
                        onInvite={handleInvite}
                        onStageChange={handleStageChange}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
        {!loading && hasNext && (
          <div className="rounded-lg border border-border bg-surface">
            <LoadMore shown={clients.length} total={total} hasNext={hasNext} loading={loadingMore} onClick={loadMore} noun="clients" />
          </div>
        )}
      </main>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Add client"
        description="Contact details are used on proposals and GST invoices."
        footer={(
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button size="sm" type="submit" form="new-client" disabled={saving}>{saving ? 'Saving…' : 'Add client'}</Button>
          </>
        )}
      >
        <form id="new-client" onSubmit={handleCreate} className="space-y-4">
          <Field label="Company name" required><input type="text" value={newClient.companyName} onChange={set('companyName')} autoComplete="organization" /></Field>
          <Field label="Contact person"><input type="text" value={newClient.contactPerson} onChange={set('contactPerson')} autoComplete="name" /></Field>
          <Field label="Email" required><input type="email" value={newClient.email} onChange={set('email')} autoComplete="email" /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Phone"><input type="tel" value={newClient.phone} onChange={set('phone')} autoComplete="tel" /></Field>
            <Field label="GSTIN" hint="Needed for intra-state tax split"><input type="text" value={newClient.gstin} onChange={set('gstin')} className="uppercase" /></Field>
          </div>
          <Field label="Stage">
            <select value={newClient.dealStage} onChange={set('dealStage')}>
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
