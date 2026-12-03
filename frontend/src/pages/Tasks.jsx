import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Trash2, Eye, EyeOff, MessageSquare, Play, Square, WifiOff } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import TaskCommentDrawer from '../components/TaskCommentDrawer';
import { useAuth } from '../context/AuthContext';
import { wsService } from '../services/websocket';
import { usePagedList, fetchOptions } from '../hooks/usePagedList';
import { Button, Field, Modal, LoadMore, StatusPill, useFeedback } from '../components/ui';
import { WakingNote, LoadError, CardListSkeleton, useSlowLoading } from '../components/LoadingStates';

const TASK_STATUSES = [
  { id: 'TODO', label: 'To do', accent: 'bg-ink-faint', tone: 'neutral' },
  { id: 'IN_PROGRESS', label: 'In progress', accent: 'bg-brass', tone: 'brass' },
  { id: 'REVIEW', label: 'In review', accent: 'bg-rust', tone: 'rust' },
  { id: 'DONE', label: 'Done', accent: 'bg-forest', tone: 'forest' },
];
const STATUS_BY_ID = Object.fromEntries(TASK_STATUSES.map((s) => [s.id, s]));
const QUEUE_KEY = 'offline_time_queue';
const EMPTY_TASK = { projectId: '', assignedToId: '', title: '', description: '', estimatedHours: 1, status: 'TODO', isClientVisible: true };

const readQueue = () => JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
const formatTimer = (totalSec) => [Math.floor(totalSec / 3600), Math.floor((totalSec % 3600) / 60), totalSec % 60]
  .map((n) => String(n).padStart(2, '0')).join(':');

function useElapsed(startTime) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startTime) { setElapsed(0); return undefined; }
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - new Date(startTime).getTime()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startTime]);
  return elapsed;
}

function TaskCard({ task, isOwner, isClient, timing, onStart, onStop, onStatus, onDelete, onComments }) {
  return (
    <article className={`group rounded-lg border bg-surface p-3.5 shadow-card transition-[border-color,box-shadow] duration-150 hover:shadow-lift ${timing ? 'border-brass ring-1 ring-brass/30' : 'border-border hover:border-ink/20'}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-sm leading-snug font-semibold text-ink">{task.title}</h3>
        {isOwner && (
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={`Delete ${task.title}`}
            className="-mt-1 -mr-1 rounded-md p-1.5 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 hover:bg-rust-soft hover:text-rust focus-visible:opacity-100 pointer-coarse:opacity-100"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {task.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">{task.description}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
        {task.assignedToName && !isClient && <span className="truncate">{task.assignedToName}</span>}
        <span className="inline-flex items-center gap-1 tabular"><Clock className="size-3" aria-hidden="true" />{(task.actualHours ?? 0).toFixed(1)} h</span>
        {isOwner && (task.isClientVisible
          ? <span className="inline-flex items-center gap-1 text-forest" title="Visible in the client portal"><Eye className="size-3" aria-hidden="true" />Client</span>
          : <span className="inline-flex items-center gap-1" title="Internal only"><EyeOff className="size-3" aria-hidden="true" />Internal</span>)}
      </div>
      <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-2.5">
        {isClient ? <StatusPill tone={STATUS_BY_ID[task.status]?.tone}>{STATUS_BY_ID[task.status]?.label ?? task.status}</StatusPill> : (
          <>
            <label className="sr-only" htmlFor={`task-status-${task.id}`}>Status of {task.title}</label>
            <select
              id={`task-status-${task.id}`}
              value={task.status}
              onChange={(e) => onStatus(task, e.target.value)}
              className="h-7 min-w-0 flex-1 rounded-md border border-border bg-paper px-2 text-xs text-ink hover:border-ink/25"
            >
              {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <button
              type="button"
              onClick={() => (timing ? onStop() : onStart(task))}
              aria-label={timing ? `Stop timer for ${task.title}` : `Start timer for ${task.title}`}
              title={timing ? 'Stop timer' : 'Start timer'}
              className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${timing ? 'bg-rust text-white hover:bg-rust/90' : 'text-ink-muted hover:bg-brass-soft hover:text-brass-dark'}`}
            >
              {timing ? <Square className="size-3 fill-current" aria-hidden="true" /> : <Play className="size-3.5 fill-current" aria-hidden="true" />}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => onComments(task)}
          aria-label={`Discussion for ${task.title}`}
          title="Discussion"
          className={`inline-flex size-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink ${isClient ? 'ml-auto' : ''}`}
        >
          <MessageSquare className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export default function Tasks() {
  const { user } = useAuth();
  const role = String(user?.role || '').toUpperCase();
  const isClient = role === 'CLIENT';
  const isOwner = role === 'OWNER';
  const { toast, confirm } = useFeedback();
  const { items: tasks, setItems: setTasks, total, hasNext, loading, loadingMore, error, reload, loadMore } =
    usePagedList('/tasks', { size: 100 });
  const slow = useSlowLoading(loading);
  const [projects, setProjects] = useState([]);
  const [staffMembers, setStaffMembers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTaskForComments, setActiveTaskForComments] = useState(null);
  const [newTask, setNewTask] = useState(EMPTY_TASK);
  const [activeTimer, setActiveTimer] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [queue, setQueue] = useState(readQueue);
  const elapsed = useElapsed(activeTimer?.startTime);

  const fetchActiveTimer = useCallback(async () => {
    if (isClient) return;
    // An offline session still running (for example after a reload) is the active timer.
    const open = readQueue().find((item) => item.type === 'SESSION' && !item.endedAt);
    if (open) {
      setActiveTimer({ id: 'offline', taskId: open.taskId, taskTitle: open.taskTitle, startTime: open.startedAt });
      return;
    }
    if (!navigator.onLine) return;
    try {
      const res = await api.get('/time-entries/active');
      setActiveTimer(res.data || null);
    } catch (err) {
      console.error(err);
    }
  }, [isClient]);

  useEffect(() => {
    fetchOptions('/projects').then((list) => {
      setProjects(list);
      setNewTask((t) => ({ ...t, projectId: t.projectId || list[0]?.id || '' }));
    }).catch((err) => console.error(err));
    if (isOwner) {
      api.get('/agency/team')
        .then((res) => setStaffMembers((res.data.members || []).filter((m) => m.enabled && m.role === 'MEMBER')))
        .catch((err) => console.error('Failed to load staff for task assignment', err));
    }
    fetchActiveTimer();
  }, [isOwner, fetchActiveTimer]);

  // Offline time tracking: actions queue in localStorage and replay when the browser reconnects.
  useEffect(() => {
    const replay = async () => {
      setIsOffline(false);
      const pending = readQueue();
      if (pending.length === 0) return;
      // Completed offline sessions go up with the times the browser recorded. A session still running
      // stays queued until it is stopped, so its minutes are not lost.
      const keep = [];
      let failed = 0;
      for (const item of pending) {
        if (item.type !== 'SESSION' || !item.endedAt) { keep.push(item); continue; }
        try {
          await api.post('/time-entries/offline-sessions', { taskId: item.taskId, startedAt: item.startedAt, endedAt: item.endedAt });
        } catch (err) {
          failed += 1;
          console.error('Failed to sync offline session', err);
        }
      }
      localStorage.setItem(QUEUE_KEY, JSON.stringify(keep));
      setQueue(keep);
      if (failed) toast(`${failed} offline ${failed === 1 ? 'session' : 'sessions'} could not be synced.`, 'error');
      else if (pending.length > keep.length) toast('Offline time synced.');
      if (keep.length === 0) fetchActiveTimer();
      reload();
    };
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', replay);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', replay);
      window.removeEventListener('offline', goOffline);
    };
  }, [fetchActiveTimer, reload, toast]);

  // Live updates: subscribe to every project on screen, including empty ones.
  const projectIds = [...new Set([...tasks.map((t) => t.projectId), ...projects.map((p) => p.id)].filter((id) => id != null))]
    .sort((a, b) => a - b).join(',');
  useEffect(() => {
    if (!['OWNER', 'MEMBER'].includes(role) || !projectIds) return undefined;
    const topics = projectIds.split(',').map((id) => `/topic/project/${id}`);
    topics.forEach((topic) => wsService.subscribe(topic, () => reload()));
    return () => topics.forEach((topic) => wsService.unsubscribe(topic));
  }, [projectIds, role, reload]);

  const writeQueue = (next) => {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
    setQueue(next);
  };

  /** Closes the open offline session in the queue and returns the queue. */
  const closeOfflineSession = (endedAt) => {
    const next = readQueue().map((item) => (item.type === 'SESSION' && !item.endedAt ? { ...item, endedAt } : item));
    writeQueue(next);
    return next;
  };

  const handleStartTimer = async (task) => {
    if (!navigator.onLine) {
      const now = new Date().toISOString();
      if (activeTimer?.id === 'offline') closeOfflineSession(now);
      // A timer started online cannot be stopped at the right time while offline; it is left running.
      writeQueue([...readQueue(), { type: 'SESSION', taskId: task.id, taskTitle: task.title, startedAt: now }]);
      setActiveTimer({ id: 'offline', taskId: task.id, taskTitle: task.title, startTime: now });
      return;
    }
    try {
      const res = await api.post(`/time-entries/start?taskId=${task.id}`);
      setActiveTimer(res.data);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not start the timer.', 'error');
    }
  };

  const handleStopTimer = async () => {
    if (!activeTimer) return;
    if (activeTimer.id === 'offline') {
      const endedAt = new Date().toISOString();
      const session = readQueue().find((item) => item.type === 'SESSION' && !item.endedAt);
      closeOfflineSession(endedAt);
      setActiveTimer(null);
      if (navigator.onLine && session) {
        try {
          await api.post('/time-entries/offline-sessions', { taskId: session.taskId, startedAt: session.startedAt, endedAt });
          writeQueue(readQueue().filter((item) => !(item.startedAt === session.startedAt && item.taskId === session.taskId)));
          toast('Time logged.');
          reload();
        } catch (err) {
          toast(err.response?.data?.message || 'Could not sync the offline session; it stays queued.', 'error');
        }
      }
      return;
    }
    if (!navigator.onLine) {
      toast('Reconnect to stop a timer that was started online.', 'error');
      return;
    }
    try {
      await api.post(`/time-entries/${activeTimer.id}/stop`);
      setActiveTimer(null);
      toast('Time logged.');
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not stop the timer.', 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/tasks', {
        ...newTask,
        projectId: Number(newTask.projectId),
        assignedToId: newTask.assignedToId ? Number(newTask.assignedToId) : null,
      });
      setShowModal(false);
      setNewTask({ ...EMPTY_TASK, projectId: projects[0]?.id || '' });
      toast('Task created.');
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not create the task.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (task, status) => {
    setTasks((list) => list.map((t) => (t.id === task.id ? { ...t, status } : t)));
    try {
      await api.put(`/tasks/${task.id}`, { ...task, status });
    } catch (err) {
      setTasks((list) => list.map((t) => (t.id === task.id ? { ...t, status: task.status } : t)));
      toast(err.response?.data?.message || 'Could not update the task.', 'error');
    }
  };

  const handleDelete = async (task) => {
    const ok = await confirm({ title: 'Delete this task?', message: `"${task.title}" and its logged time entries are removed.`, confirmLabel: 'Delete task', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/tasks/${task.id}`);
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete the task.', 'error');
    }
  };

  const setField = (key) => (e) => setNewTask((t) => ({ ...t, [key]: e.target.value }));

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-paper">
      <Navbar
        title={isClient ? 'Milestones' : 'Tasks'}
        description={isClient ? 'Deliverables the agency is working on for you' : 'Track work, log time and hand off for review'}
        onQuickAction={isOwner ? () => setShowModal(true) : null}
        actionLabel="New task"
      />

      <main className="flex-1 space-y-4 px-4 py-6 md:px-8">
        {isOffline && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-rust/30 bg-rust-soft px-4 py-3 text-sm text-ink">
            <span className="flex items-center gap-2"><WifiOff className="size-4 text-rust" aria-hidden="true" />You are offline. Timer actions are saved and will sync when you reconnect.</span>
            {queue.length > 0 && <StatusPill tone="rust">{queue.length} queued</StatusPill>}
          </div>
        )}

        {activeTimer && (
          <div role="timer" aria-live="off" className="flex flex-col gap-3 rounded-lg border border-brass/40 bg-surface px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex size-2.5 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex size-full rounded-full bg-rust opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2.5 rounded-full bg-rust" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">Timer running{isOffline ? ' (offline)' : ''}</p>
                <p className="truncate text-sm font-semibold text-ink">{activeTimer.taskTitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xl font-semibold text-ink tabular">{formatTimer(elapsed)}</span>
              <Button variant="danger" size="sm" onClick={handleStopTimer}><Square className="size-3 fill-current" aria-hidden="true" />Stop and log</Button>
            </div>
          </div>
        )}

        <WakingNote show={slow} />
        {error && !loading && <LoadError message="Could not load tasks." onRetry={reload} />}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STATUSES.map((status) => {
            const column = tasks.filter((t) => t.status === status.id);
            return (
              <section key={status.id} aria-label={`${status.label} tasks`} className="flex min-w-0 flex-col rounded-lg bg-ink/[0.03] p-2">
                <header className="flex items-center gap-2 px-1.5 pt-1 pb-2.5">
                  <span className={`size-2 rounded-full ${status.accent}`} aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-ink">{status.label}</h2>
                  <span className="ml-auto text-xs text-ink-muted tabular">{loading ? '–' : column.length}</span>
                </header>
                <div className="relative space-y-2 overflow-y-auto md:max-h-[calc(100dvh-13rem)] md:pr-0.5">
                  {loading ? <CardListSkeleton rows={3} label={`Loading ${status.label}`} /> : column.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-ink-faint">Nothing here</p>
                  ) : column.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      isOwner={isOwner}
                      isClient={isClient}
                      timing={activeTimer?.taskId === task.id}
                      onStart={handleStartTimer}
                      onStop={handleStopTimer}
                      onStatus={handleStatusChange}
                      onDelete={handleDelete}
                      onComments={setActiveTaskForComments}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        {!loading && hasNext && (
          <div className="rounded-lg border border-border bg-surface">
            <LoadMore shown={tasks.length} total={total} hasNext={hasNext} loading={loadingMore} onClick={loadMore} noun="tasks" />
          </div>
        )}
      </main>

      {activeTaskForComments && (
        <TaskCommentDrawer task={activeTaskForComments} onClose={() => setActiveTaskForComments(null)} />
      )}

      {isOwner && (
        <Modal
          open={showModal}
          onClose={() => setShowModal(false)}
          title="New task"
          footer={(
            <>
              <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button size="sm" type="submit" form="new-task" disabled={saving}>{saving ? 'Saving…' : 'Create task'}</Button>
            </>
          )}
        >
          <form id="new-task" onSubmit={handleCreate} className="space-y-4">
            <Field label="Project" required>
              <select value={newTask.projectId} onChange={setField('projectId')}>
                <option value="">Select a project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.clientName}</option>)}
              </select>
            </Field>
            <Field label="Title" required><input type="text" value={newTask.title} onChange={setField('title')} /></Field>
            <Field label="Description"><textarea rows={3} value={newTask.description} onChange={setField('description')} className="field-sizing-content min-h-20" /></Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Assign to" hint={staffMembers.length === 0 ? 'Invite staff from Team to assign work.' : undefined}>
                <select value={newTask.assignedToId} onChange={setField('assignedToId')}>
                  <option value="">Unassigned</option>
                  {staffMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Estimate (hours)"><input type="number" min="0" step="0.5" value={newTask.estimatedHours} onChange={setField('estimatedHours')} /></Field>
            </div>
            <label className="flex items-center gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={newTask.isClientVisible}
                onChange={(e) => setNewTask((t) => ({ ...t, isClientVisible: e.target.checked }))}
                className="size-4 rounded border-border accent-brass"
              />
              Show this task in the client portal
            </label>
          </form>
        </Modal>
      )}
    </div>
  );
}
