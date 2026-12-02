import React from 'react';
import { TrendingUp, Users, FileText } from 'lucide-react';
import { Card, CardHeader, inr } from './ui';
import { monthLabel, pipelineRows, invoiceRows } from '../utils/dashboardStats';

const compact = (n) => (n >= 100000 ? `${(n / 100000).toFixed(1)}L` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${Math.round(n)}`);

/** Paid revenue per month: bars with the value printed on each, so no axis reading is needed. */
export function RevenueChart({ months = [] }) {
  const values = months.map((m) => Number(m.value) || 0);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const lastIndex = months.length - 1;
  return (
    <Card className="flex h-full flex-col">
      <CardHeader icon={TrendingUp} title="Revenue collected" action={<span className="tabular">{inr(total)} · last 6 months</span>} />
      {total === 0 ? (
        <p className="flex flex-1 items-center justify-center px-6 py-10 text-center text-sm text-ink-muted">
          No paid invoices in the last six months. Revenue shows here once an invoice is paid.
        </p>
      ) : (
        <div className="flex flex-1 items-end gap-3 px-5 pt-6 pb-4" role="img" aria-label={`Paid revenue by month: ${months.map((m) => `${monthLabel(m.month)} ${inr(m.value)}`).join(', ')}`}>
          {months.map((m, i) => {
            const value = Number(m.value) || 0;
            return (
              <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                <span className={`text-[11px] tabular ${value ? 'text-ink' : 'text-ink-faint'}`}>{value ? compact(value) : '–'}</span>
                <div className="flex h-36 w-full items-end">
                  <div
                    className={`w-full rounded-t-[3px] transition-[height] duration-500 ${i === lastIndex ? 'bg-forest' : 'bg-forest/70'}`}
                    style={{ height: `${Math.max(value ? 3 : 0, (value / max) * 100)}%` }}
                  />
                </div>
                <span className={`text-xs ${i === lastIndex ? 'font-semibold text-ink' : 'text-ink-muted'}`}>{monthLabel(m.month)}</span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function PipelineCard({ pipeline }) {
  const rows = pipelineRows(pipeline);
  const total = rows.reduce((s, r) => s + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="h-full">
      <CardHeader icon={Users} title="Pipeline" action={<span className="tabular">{total} clients</span>} />
      <ul className="space-y-3 px-5 py-4">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-ink">{r.label}</span>
              <span className="tabular text-ink-muted">{r.count}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-paper">
              <div
                className={`h-full rounded-full ${r.key === 'LOST' ? 'bg-ink-faint/50' : r.key === 'WON' ? 'bg-forest' : 'bg-brass'}`}
                style={{ width: `${(r.count / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function InvoiceStatusCard({ invoicesByStatus }) {
  const rows = invoiceRows(invoicesByStatus);
  const grand = Math.max(1, rows.reduce((s, r) => s + r.total, 0));
  return (
    <Card className="h-full">
      <CardHeader icon={FileText} title="Invoices" action="by value" />
      <div className="space-y-4 px-5 py-4">
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={rows.map((r) => `${r.label} ${inr(r.total)}`).join(', ')}>
          {rows.filter((r) => r.total > 0).map((r) => (
            <div key={r.key} className={r.bar} style={{ width: `${(r.total / grand) * 100}%` }} />
          ))}
        </div>
        <ul className="space-y-2.5 text-xs">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-ink"><span className={`size-2 rounded-full ${r.bar}`} aria-hidden="true" />{r.label}<span className="text-ink-faint tabular">{r.count}</span></span>
              <span className="tabular text-ink">{inr(r.total)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
