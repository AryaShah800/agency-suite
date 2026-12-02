import React, { useEffect, useState } from 'react';
import { Briefcase, Calendar, Receipt, Trash2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePagedList, fetchOptions } from '../hooks/usePagedList';
import { Button, Card, EmptyState, Field, LoadMore, Modal, StatusPill, inr, useFeedback } from '../components/ui';
import { WakingNote, LoadError, CardListSkeleton, useSlowLoading } from '../components/LoadingStates';
import { dueLabel } from '../utils/dashboardStats';

const EMPTY_PROJECT = { clientId: '', title: '', description: '', budget: '', deadline: '' };
const EMPTY_EXPENSE = { description: '', amount: '', category: 'Contractor' };

/** Budget minus labour (logged value) minus recorded expenses, from fields the list already carries. */
export function profitOf(project) {
  const revenue = Number(project.budget) || 0;
  const cost = (Number(project.loggedValue) || 0) + (Number(project.expenseTotal) || 0);
  const net = revenue - cost;
  return { revenue, cost, net, margin: revenue > 0 ? Math.round((net / revenue) * 100) : 0 };
}

function ProjectCard({ project, isOwner, onDelete, onExpense }) {
  const due = dueLabel(project.deadline);
  const p = profitOf(project);
  const usedPct = p.revenue > 0 ? Math.min(100, Math.round((p.cost / p.revenue) * 100)) : 0;
  return (
    <Card as="article" className="group flex flex-col p-5 transition-[border-color,box-shadow] duration-150 hover:border-ink/20 hover:shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-brass-dark">{project.clientName}</p>
          <h3 className="mt-0.5 font-display text-base leading-snug font-semibold text-ink">{project.title}</h3>
        </div>
        {isOwner && (
          <button type="button" onClick={() => onDelete(project)} aria-label={`Delete ${project.title}`}
            className="-mt-1 -mr-1 rounded-md p-1.5 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 hover:bg-rust-soft hover:text-rust focus-visible:opacity-100 pointer-coarse:opacity-100">
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {project.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">{project.description}</p>}

      {isOwner && (
        <div className="mt-4 space-y-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-ink-muted">Cost so far</span>
            <span className="text-ink tabular">{inr(p.cost)} <span className="text-ink-faint">/ {inr(p.revenue)}</span></span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-paper" aria-hidden="true">
            <div className={`h-full rounded-full ${usedPct > 85 ? 'bg-rust' : usedPct > 60 ? 'bg-brass' : 'bg-forest'}`} style={{ width: `${usedPct}%` }} />
          </div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-ink-muted">Net margin</span>
            <span className={`font-semibold tabular ${p.margin < 20 ? 'text-rust' : p.margin < 50 ? 'text-brass-dark' : 'text-forest'}`}>{p.margin}% · {inr(p.net)}</span>
          </div>
        </div>
      )}

      <div className="min-h-4 flex-1" aria-hidden="true" />
      <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-ink-muted"><Calendar className="size-3.5" aria-hidden="true" /><StatusPill tone={due.tone}>{due.text}</StatusPill></span>
        {isOwner && (
          <Button variant="ghost" size="sm" onClick={() => onExpense(project)}><Receipt className="size-3.5" aria-hidden="true" />Log expense</Button>
        )}
      </div>
    </Card>
  );
}

export default function Projects() {
  const { user } = useAuth();
  const isOwner = String(user?.role || '').toUpperCase() === 'OWNER';
  const { toast, confirm } = useFeedback();
  const { items: projects, total, hasNext, loading, loadingMore, error, reload, loadMore } = usePagedList('/projects', { size: 24 });
  const slow = useSlowLoading(loading);
  const [clients, setClients] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [expenseFor, setExpenseFor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [newProject, setNewProject] = useState(EMPTY_PROJECT);
  const [newExpense, setNewExpense] = useState(EMPTY_EXPENSE);

  useEffect(() => {
    if (isOwner) fetchOptions('/clients').then(setClients).catch((err) => console.error(err));
  }, [isOwner]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/projects', newProject);
      setShowModal(false);
      setNewProject(EMPTY_PROJECT);
      toast('Project created.');
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not create the project.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/projects/${expenseFor.id}/expenses`, newExpense);
      toast(`Expense logged on ${expenseFor.title}.`);
      setExpenseFor(null);
      setNewExpense(EMPTY_EXPENSE);
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not log the expense.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (project) => {
    const ok = await confirm({ title: `Delete ${project.title}?`, message: 'Projects with tasks or invoices cannot be deleted.', confirmLabel: 'Delete project', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/projects/${project.id}`);
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete the project.', 'error');
    }
  };

  const setP = (key) => (e) => setNewProject((p) => ({ ...p, [key]: e.target.value }));
  const setE = (key) => (e) => setNewExpense((x) => ({ ...x, [key]: e.target.value }));

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-paper">
      <Navbar
        title="Projects"
        description={isOwner ? 'Budget, cost and margin for every engagement' : user?.role === 'CLIENT' ? 'Work underway for you' : 'Projects with work assigned to you'}
        onQuickAction={isOwner ? () => setShowModal(true) : null}
        actionLabel="New project"
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-6 md:px-8">
        <WakingNote show={slow} />
        {error && !loading && <LoadError message="Could not load projects." onRetry={reload} />}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => <CardListSkeleton key={i} rows={1} label="Loading projects" />)}
          </div>
        ) : projects.length === 0 ? (
          <Card><EmptyState icon={Briefcase} title="No projects yet" action={isOwner && <Button size="sm" onClick={() => setShowModal(true)}>Create a project</Button>}>
            Projects are created here or automatically when a client accepts a proposal.
          </EmptyState></Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} isOwner={isOwner} onDelete={handleDelete} onExpense={setExpenseFor} />
              ))}
            </div>
            {hasNext && <Card><LoadMore shown={projects.length} total={total} hasNext={hasNext} loading={loadingMore} onClick={loadMore} noun="projects" /></Card>}
          </>
        )}
      </main>

      {isOwner && (
        <>
          <Modal
            open={Boolean(expenseFor)}
            onClose={() => setExpenseFor(null)}
            title="Log an expense"
            description={expenseFor ? `Vendor costs and overheads on ${expenseFor.title} reduce its margin.` : undefined}
            footer={(
              <>
                <Button variant="secondary" size="sm" onClick={() => setExpenseFor(null)}>Cancel</Button>
                <Button size="sm" type="submit" form="new-expense" disabled={busy}>{busy ? 'Saving…' : 'Log expense'}</Button>
              </>
            )}
          >
            <form id="new-expense" onSubmit={handleCreateExpense} className="space-y-4">
              <Field label="Description" required><input type="text" value={newExpense.description} onChange={setE('description')} placeholder="e.g. Contract designer, hosting" /></Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Amount (₹)" required><input type="number" min="0" step="0.01" value={newExpense.amount} onChange={setE('amount')} /></Field>
                <Field label="Category">
                  <select value={newExpense.category} onChange={setE('category')}>
                    {['Contractor', 'Software', 'Hosting', 'Overhead'].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
              </div>
            </form>
          </Modal>

          <Modal
            open={showModal}
            onClose={() => setShowModal(false)}
            title="New project"
            footer={(
              <>
                <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button size="sm" type="submit" form="new-project" disabled={busy}>{busy ? 'Saving…' : 'Create project'}</Button>
              </>
            )}
          >
            <form id="new-project" onSubmit={handleCreate} className="space-y-4">
              <Field label="Client" required hint={clients.length === 0 ? 'Add a client first.' : undefined}>
                <select value={newProject.clientId} onChange={setP('clientId')}>
                  <option value="">Select a client</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.companyName}</option>)}
                </select>
              </Field>
              <Field label="Title" required><input type="text" value={newProject.title} onChange={setP('title')} /></Field>
              <Field label="Description"><textarea rows={3} value={newProject.description} onChange={setP('description')} className="field-sizing-content min-h-20" /></Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Budget (₹)" required><input type="number" min="0" value={newProject.budget} onChange={setP('budget')} /></Field>
                <Field label="Deadline"><input type="date" value={newProject.deadline} onChange={setP('deadline')} /></Field>
              </div>
            </form>
          </Modal>
        </>
      )}
    </div>
  );
}

