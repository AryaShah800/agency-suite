import test from 'node:test';
import assert from 'node:assert/strict';
import { monthLabel, pipelineRows, invoiceRows, outstanding, daysUntil, dueLabel, percent } from './dashboardStats.js';

test('monthLabel turns a YearMonth into a short month name', () => {
  assert.equal(monthLabel('2026-07'), 'Jul');
  assert.equal(monthLabel('2026-12'), 'Dec');
});

test('pipelineRows reports every stage in order, including empty ones', () => {
  assert.deepEqual(pipelineRows({ WON: 2, LEAD: 1 }).map((r) => [r.key, r.count]), [
    ['LEAD', 1], ['CONTACTED', 0], ['PROPOSAL_SENT', 0], ['WON', 2], ['LOST', 0],
  ]);
  assert.equal(pipelineRows(null).length, 5);
});

test('invoiceRows orders statuses and keeps only those the viewer received', () => {
  const rows = invoiceRows([
    { status: 'SENT', count: 1, total: '200.00' },
    { status: 'PAID', count: 2, total: '150.50' },
  ]);
  assert.deepEqual(rows.map((r) => [r.key, r.count, r.total]), [['PAID', 2, 150.5], ['SENT', 1, 200]]);
});

test('outstanding adds sent and overdue totals only', () => {
  assert.equal(outstanding([
    { status: 'PAID', total: '100' }, { status: 'SENT', total: '40' }, { status: 'OVERDUE', total: '2.5' }, { status: 'DRAFT', total: '9' },
  ]), 42.5);
});

test('daysUntil and dueLabel describe deadlines relative to today', () => {
  const now = new Date(2026, 11, 2);
  assert.equal(daysUntil('2026-12-12', now), 10);
  assert.equal(daysUntil('2026-11-30', now), -2);
  assert.deepEqual(dueLabel('2026-11-30', now), { text: '2 days overdue', tone: 'rust' });
  assert.deepEqual(dueLabel('2026-12-02', now), { text: 'Due today', tone: 'brass' });
  assert.deepEqual(dueLabel('2026-12-03', now), { text: 'Due in 1 day', tone: 'brass' });
  assert.equal(dueLabel(null, now).text, 'No deadline');
});

test('percent is clamped and safe for empty totals', () => {
  assert.equal(percent(1, 4), 25);
  assert.equal(percent(9, 4), 100);
  assert.equal(percent(1, 0), 0);
});
