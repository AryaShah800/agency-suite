# UI audit — round 7 (Dec 2026)

Before/after screenshots were taken on the seeded demo workspace at 1440×900 and 390×844.

## Problems found

| Area | Before | Fix |
| --- | --- | --- |
| Contrast | Brass `#B8860B` with white text was 3.25:1 (fails WCAG AA) | Brass `#9A6F07` (4.52:1), darker muted/faint ink |
| Dashboard | KPIs at the bottom; browser downloaded every project, task and invoice to compute totals; invented "On schedule" status | One `/dashboard/summary` call; KPIs first; real due/overdue state per project |
| Clients | Cards overflowed their columns; the Lost column was clipped | Horizontally scrolling grid with fixed minimum column width |
| Tasks | Board was ~4,700px tall | Columns scroll independently on desktop |
| Projects | One profitability request per project (N+1) | `expenseTotal` and `loggedValue` come with the paged list |
| Feedback | `window.alert`/`confirm` | Toasts and an accessible confirm dialog |
| Forms | Labels not tied to inputs; modals without focus handling | `Field` links label, hint and control; native `<dialog>` modal |
| Copy | "Tax Invoice Ledger & Tax Engine", "Task Board & PWA Offline Sync" | Plain page names: Invoices, Tasks, Clients, Projects, Proposals |
| Lists | Unbounded `GET` lists | Paged responses with "Load more" |

## Still open

- `AiGenerator.jsx` is ~1,300 lines and should be split into steps.
- No dark theme.
