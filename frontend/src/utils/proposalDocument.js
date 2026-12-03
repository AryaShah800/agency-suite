// Pure builders for the proposal document: the commercial table, the legal terms and the standalone HTML file.
// The page, the published proposal and the download all use these, so the client sees the same numbers.
import { calculateCommercials } from './taxMath.js';
import { formatMarkdownToHtml } from './formatUtils.js';

const CELL = 'padding: 8px; border: 1px solid #e4dfd3;';
const CELL_R = `${CELL} text-align: right;`;

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCurrency(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 0 }).format(amount);
}

/** Tax summary and payment schedule. Returns a placeholder paragraph until a budget is entered. */
export function commercialsHtml({ formData, agencySettings, paymentMilestones }) {
  if (!formData.totalBudget) return '<p><i>Commercial details not fully specified.</i></p>';
  const money = (n) => formatCurrency(n, formData.currency || 'INR');
  const lut = escapeHtml(agencySettings.lutDetails || 'LUT');
  const results = calculateCommercials({
    budget: formData.totalBudget,
    clientCountry: formData.clientCountry,
    clientState: formData.clientState,
    agencyState: agencySettings.state,
    isGstRegistered: agencySettings.isGstRegistered,
    startDate: formData.startDate,
    paymentMilestones,
  });

  const taxDesc = results.taxType === 'None' ? 'No Tax Applicable'
    : results.taxType === 'Export' ? `Export of Services (Zero-rated under ${lut})`
      : `${results.taxType} @${results.gstRate * 100}%`;

  const rows = results.invoices.map((inv) => `<tr><td style="${CELL}">${escapeHtml(inv.label)}</td><td style="${CELL_R}">${inv.percentage}%</td><td style="${CELL_R}">${inv.dueDate}</td><td style="${CELL_R}">${money(inv.invoiceTotal)}</td></tr>`).join('');
  const note = results.taxType === 'Export'
    ? `Note: Invoices will be generated in foreign currency via SWIFT/Wire Transfer with no local tax applied under ${lut}.`
    : 'Note: TDS (Tax Deducted at Source) under section 194J may be applicable. Please issue Form 16A accordingly.';

  return `
      <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px;">
        <tr style="background: #f4ecdc;"><th style="${CELL} text-align: left;">Description</th><th style="${CELL_R}">Amount</th></tr>
        <tr><td style="${CELL}">Total Project Cost (${escapeHtml(formData.pricingType)})</td><td style="${CELL_R}">${money(results.baseBudget)}</td></tr>
        ${results.taxType !== 'None' ? `<tr><td style="${CELL}">Taxes (${taxDesc})</td><td style="${CELL_R}">${money(results.gstAmount)}</td></tr>` : ''}
        <tr style="font-weight: bold;"><td style="${CELL}">Grand Total</td><td style="${CELL_R}">${money(results.grandTotal)}</td></tr>
      </table>
      <p style="margin-top: 8px; font-size: 12px; color: #666;"><em>All figures above are ${results.taxType === 'None' ? 'exclusive' : 'inclusive'} of applicable taxes.</em></p>
      <h4 style="margin-top: 24px; font-family: Georgia, serif; font-size: 16px;">Payment Schedule</h4>
      <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px;">
        <tr style="background: #f4ecdc;"><th style="${CELL} text-align: left;">Milestone</th><th style="${CELL_R}">%</th><th style="${CELL_R}">Due Date</th><th style="${CELL_R}">Invoice Total</th></tr>${rows}</table>
      <p style="margin-top: 16px; font-size: 13px; color: #666;">${note}</p>`;
}

/** The agency's clause template as a list, plus a validity date 14 days from {@code now}. */
export function legalTermsHtml(legalTemplate = '', now = new Date()) {
  const items = legalTemplate.split('\n').filter((line) => line.trim() !== '')
    .map((line) => `<li style="margin-bottom: 12px;">${escapeHtml(line)}</li>`).join('');
  const validUntil = new Date(now);
  validUntil.setDate(validUntil.getDate() + 14);
  const dateStr = validUntil.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
  return `
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.6;">
        ${items}
        <li><strong>Proposal Validity:</strong> The terms and pricing in this proposal remain valid until ${dateStr}.</li>
      </ul>`;
}

const sectionNumber = (n) => String(n).padStart(2, '0');

const DOCUMENT_CSS = `
    @media print { body { margin: 20mm 15mm; } .no-print { display: none; } }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; max-width: 820px; margin: 40px auto;
      padding: 0 24px; color: #1c1b19; background: #faf8f5; line-height: 1.7; }
    .badge { display: inline-block; font-family: monospace; font-size: 11px; letter-spacing: 0.15em; color: #7a5806;
      background: #f4ecdc; padding: 4px 8px; border-radius: 4px; font-weight: 700; }
    .header { border-bottom: 2px solid #e4dfd3; padding-bottom: 24px; margin: 16px 0 32px; }
    h1 { font-family: Georgia, serif; font-size: 32px; margin: 12px 0 6px; font-weight: 700; }
    .subtitle { color: #625f59; font-size: 14px; margin: 0; }
    .agency-tag { font-size: 12px; color: #7a5806; font-weight: 600; margin-top: 8px; }
    .section { background: #fff; border: 1px solid #e4dfd3; border-radius: 8px; padding: 24px; margin-bottom: 24px; }
    .section-title { font-family: Georgia, serif; font-size: 18px; margin: 0 0 16px; display: flex; align-items: center;
      gap: 8px; border-bottom: 1px solid #f0ece3; padding-bottom: 10px; }
    .section-num { font-family: monospace; font-size: 13px; color: #7a5806; background: #f9f5ed; padding: 2px 6px; border-radius: 4px; }
    .section-body { font-size: 14px; color: #2b2926; }
    ul, ol { padding-left: 24px; margin: 8px 0; } li { margin-bottom: 6px; }
    blockquote { border-left: 3px solid #9a6f07; margin: 12px 0; padding: 6px 14px; background: #faf6ed; font-style: italic; color: #555; }
    .footer { text-align: center; font-size: 12px; color: #857e72; margin-top: 48px; border-top: 1px solid #e4dfd3; padding-top: 20px; }`;

/** A self-contained HTML file: AI sections, then the computed commercials and the legal terms. */
export function buildProposalDocument({ title, blocks, agencyName, commercials, legal, year = new Date().getFullYear(),
  renderMarkdown = formatMarkdownToHtml }) {
  const safeTitle = escapeHtml(title);
  const agency = escapeHtml(agencyName || 'Your Agency');
  const section = (n, heading, body) =>
    `<div class="section"><h2 class="section-title"><span class="section-num">${sectionNumber(n)}</span> ${heading}</h2><div class="section-body">${body}</div></div>`;
  const content = blocks.map((block, i) => section(i + 1, escapeHtml(block.title), renderMarkdown(block.content))).join('');
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${safeTitle}</title>
  <style>${DOCUMENT_CSS}
  </style>
</head>
<body>
  <div class="header">
    <span class="badge">CONFIDENTIAL PROPOSAL DRAFT</span>
    <h1>${safeTitle}</h1>
    <p class="subtitle">A customized technical scope and commercial specification.</p>
    <div class="agency-tag">Prepared by ${agency}</div>
  </div>
  ${content}
  ${section(blocks.length + 1, 'Commercial Terms &amp; Payment Schedule', commercials)}
  ${section(blocks.length + 2, 'Standard Legal Terms', legal)}
  <div class="footer"><p>© ${year} ${agency}. All Rights Reserved. Commercial In Confidence.</p></div>
</body>
</html>`;
}

export function fileNameFor(title) {
  return `${(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'proposal-draft'}.html`;
}

/** Plain text of every section, for pasting into an email. */
export function plainText(blocks, htmlToText) {
  return blocks.map((b) => `${b.title}\n${htmlToText(b.content || '').trim()}`).join('\n\n');
}
