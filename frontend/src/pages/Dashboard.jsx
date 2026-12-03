import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Briefcase, History, Sparkles } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RevenueChart, PipelineCard, InvoiceStatusCard } from '../components/DashboardCharts';
import { Card, CardHeader, EmptyState, StatusPill, inr } from '../components/ui';
import { Skeleton, WakingNote, LoadError, CardListSkeleton, useSlowLoading } from '../components/LoadingStates';
import { dueLabel, outstanding, percent } from '../utils/dashboardStats';

function Kpi({ label, value, detail, tone, loading }) {
  return (
    <Card className="min-w-0 px-4 py-4 sm:px-5">
      <p className="text-xs font-medium text-ink-muted">{label}</p>
      {loading ? <Skeleton className="mt-2 h-8 w-28" /> : (
        <p className="mt-1 truncate font-display text-[22px] leading-tight font-semibold text-ink tabular sm:text-[28px]">{value}</p>
      )}
      {detail && !loading && (
        <p className={`mt-1 text-xs ${tone === 'rust' ? 'text-rust' : tone === 'forest' ? 'text-forest' : 'text-ink-muted'}`}>{detail}</p>
      )}
    </Card>
  );
}

function ProjectRow({ project, showBudget }) {
  const done = percent(project.tasksDone, project.taskCount);
  const complete = project.taskCount > 0 && project.tasksDone === project.taskCount;
  const due = complete ? { text: 'Complete', tone: 'forest' } : dueLabel(project.deadline);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">{project.title}</p>
        <p className="truncate text-xs text-ink-muted">{project.clientName}</p>
      </div>
      <div className="text-right">
        <StatusPill tone={due.tone}>{due.text}</StatusPill>
        {showBudget && project.budget != null && <p className="mt-1 text-xs text-ink-muted tabular">{inr(project.budget)}</p>}
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={100} aria-label={`${project.title} progress`}>
          <div className="h-full rounded-full bg-forest" style={{ width: `${done}%` }} />
        </div>
        <span className="w-24 shrink-0 text-right text-xs text-ink-muted tabular">{project.tasksDone}/{project.taskCount} tasks</span>
      </div>
    </li>
  );
}

function ActivityFeed({ events }) {
  if (events.length === 0) return <EmptyState icon={History} title="No activity yet">Invoices, proposals and task changes appear here.</EmptyState>;
  return (
    <ol className="divide-y divide-border">
      {events.map((evt) => (
        <li key={evt.id} className="flex gap-3 px-5 py-3">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brass" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink">{evt.details}</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {evt.actor} · <time dateTime={evt.timestamp}>{new Date(evt.timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const isClient = user?.role === 'CLIENT';
  const [summary, setSummary] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const slow = useSlowLoading(loading);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [summaryRes, auditRes] = await Promise.all([
        api.get('/dashboard/summary'),
        isClient ? Promise.resolve(null) : api.get('/audit-events', { params: { size: 6 } }),
      ]);
      setSummary(summaryRes.data);
      setEvents(auditRes?.data?.items ?? []);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [isClient]);

  useEffect(() => { load(); }, [load]);

  const s = summary ?? {};
  const owed = outstanding(s.invoicesByStatus);
  const overdue = (s.invoicesByStatus ?? []).find((row) => row.status === 'OVERDUE');
  const openTasks = (s.taskCount ?? 0) - (s.tasksDone ?? 0);
  const budgetUsed = percent(s.loggedValue, s.totalBudget);
  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-paper">
      <Navbar
        title={isClient ? 'Overview' : 'Dashboard'}
        description={isClient ? `Welcome back, ${firstName}. Here is where your projects stand.` : `${user?.agencyName || 'Your agency'} at a glance`}
        actions={!isClient && (
          <Link to="/ai-generator" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brass px-3 text-xs font-semibold text-white shadow-card transition-colors hover:bg-brass-dark">
            <Sparkles className="size-3.5" aria-hidden="true" /> New proposal
          </Link>
        )}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 md:px-8">
        <WakingNote show={slow} />
        {error && !loading && <LoadError message="We could not load the dashboard data." onRetry={load} />}

        {!error && (
          <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {isClient ? (
              <>
                <Kpi loading={loading} label="Budget used" value={`${budgetUsed}%`} detail={`${inr(s.loggedValue)} of ${inr(s.totalBudget)}`} />
                <Kpi loading={loading} label="Tasks complete" value={`${s.tasksDone ?? 0}/${s.taskCount ?? 0}`} detail={`${percent(s.tasksDone, s.taskCount)}% delivered`} tone="forest" />
                <Kpi loading={loading} label="Paid to date" value={inr(s.paidRevenue)} />
                <Kpi loading={loading} label="Amount due" value={inr(owed)} detail={overdue?.count ? `${overdue.count} overdue` : 'Nothing overdue'} tone={overdue?.count ? 'rust' : 'forest'} />
              </>
            ) : (
              <>
                <Kpi loading={loading} label="Revenue collected" value={inr(s.paidRevenue)} detail="All paid invoices" />
                <Kpi loading={loading} label="Outstanding" value={inr(owed)} detail={overdue?.count ? `${overdue.count} overdue · ${inr(overdue.total)}` : 'Nothing overdue'} tone={overdue?.count ? 'rust' : 'forest'} />
                <Kpi loading={loading} label="Active projects" value={s.projectCount ?? 0} detail={`${s.clientCount ?? 0} clients`} />
                <Kpi loading={loading} label="Open tasks" value={openTasks} detail={`${s.tasksDone ?? 0} done of ${s.taskCount ?? 0}`} />
              </>
            )}
          </section>
        )}

        {isClient && !loading && s.awaitingReview?.length > 0 && (
          <div role="status" className="flex flex-col gap-3 rounded-lg border border-rust/30 bg-rust-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-rust" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-ink">{s.awaitingReview.length} {s.awaitingReview.length === 1 ? 'deliverable needs' : 'deliverables need'} your review</p>
                <p className="mt-0.5 text-sm text-ink-muted">{s.awaitingReview.map((t) => t.title).join(', ')}</p>
              </div>
            </div>
            <Link to="/tasks" className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-md bg-rust px-3 text-xs font-semibold text-white hover:bg-rust/90 sm:self-auto">
              Review <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        {!isClient && !loading && !error && (
          <div data-testid="dashboard-charts" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6"><RevenueChart months={s.revenueByMonth} /></div>
            <div className="lg:col-span-3"><PipelineCard pipeline={s.pipeline} /></div>
            <div className="lg:col-span-3"><InvoiceStatusCard invoicesByStatus={s.invoicesByStatus} /></div>
          </div>
        )}

        {!error && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className={isClient ? 'lg:col-span-12' : 'lg:col-span-7'}>
              <CardHeader
                icon={Briefcase}
                title={isClient ? 'Your projects' : 'Recent projects'}
                action={!loading && <Link to="/projects" className="font-medium text-brass-dark hover:underline">View all {s.projectCount}</Link>}
              />
              {loading ? <div className="p-5"><CardListSkeleton rows={3} label="Loading project health" /></div>
                : s.recentProjects?.length ? (
                  <ul className="divide-y divide-border">
                    {s.recentProjects.map((p) => <ProjectRow key={p.id} project={p} showBudget={s.totalBudget != null} />)}
                  </ul>
                ) : <EmptyState icon={Briefcase} title="No projects yet">Projects appear here once a proposal is accepted or a project is created.</EmptyState>}
            </Card>

            {!isClient && (
              <Card className="lg:col-span-5">
                <CardHeader icon={History} title="Recent activity" />
                {loading ? <div className="p-5"><CardListSkeleton rows={4} label="Loading activity" /></div> : <ActivityFeed events={events} />}
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
