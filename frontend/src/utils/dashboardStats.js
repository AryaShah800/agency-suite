export const STAGES = [
  { key: 'LEAD', label: 'Lead' },
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'PROPOSAL_SENT', label: 'Proposal sent' },
  { key: 'WON', label: 'Won' },
  { key: 'LOST', label: 'Lost' },
];

export const STATUS_STYLE = {
  PAID: { label: 'Paid', bar: 'bg-forest' },
  SENT: { label: 'Sent', bar: 'bg-brass' },
  OVERDUE: { label: 'Overdue', bar: 'bg-rust' },
  DRAFT: { label: 'Draft', bar: 'bg-ink-faint/50' },
};

/** "2026-07" -> "Jul" (en-IN short month). */
export function monthLabel(yearMonth) {
  const [y, m] = String(yearMonth).split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'short' });
}

/** Server pipeline map -> ordered rows for every stage, including empty ones. */
export function pipelineRows(pipeline = {}) {
  return STAGES.map((s) => ({ ...s, count: Number(pipeline?.[s.key]) || 0 }));
}

/** Server invoice totals -> rows with labels and colours, in a fixed order. */
export function invoiceRows(invoicesByStatus = []) {
  const byStatus = Object.fromEntries((invoicesByStatus || []).map((row) => [row.status, row]));
  return Object.keys(STATUS_STYLE)
    .filter((key) => byStatus[key])
    .map((key) => ({ key, ...STATUS_STYLE[key], count: byStatus[key].count, total: Number(byStatus[key].total) || 0 }));
}

/** Amount still to be collected: sent plus overdue invoices. */
export function outstanding(invoicesByStatus = []) {
  return (invoicesByStatus || [])
    .filter((row) => row.status === 'SENT' || row.status === 'OVERDUE')
    .reduce((sum, row) => sum + (Number(row.total) || 0), 0);
}

/** Whole days from today to an ISO date (negative when past). */
export function daysUntil(isoDate, now = new Date()) {
  if (!isoDate) return null;
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const due = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86400000);
}

export function dueLabel(isoDate, now = new Date()) {
  const days = daysUntil(isoDate, now);
  if (days === null) return { text: 'No deadline', tone: 'neutral' };
  if (days < 0) return { text: `${-days} day${days === -1 ? '' : 's'} overdue`, tone: 'rust' };
  if (days === 0) return { text: 'Due today', tone: 'brass' };
  if (days <= 14) return { text: `Due in ${days} day${days === 1 ? '' : 's'}`, tone: 'brass' };
  return { text: `Due ${new Date(isoDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, tone: 'neutral' };
}

export function percent(part, whole) {
  return whole > 0 ? Math.min(100, Math.round((Number(part) / Number(whole)) * 100)) : 0;
}
