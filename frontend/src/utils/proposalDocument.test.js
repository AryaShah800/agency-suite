import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildProposalDocument, commercialsHtml, escapeHtml, fileNameFor, legalTermsHtml } from './proposalDocument.js';

const settings = { state: 'Maharashtra', isGstRegistered: true, lutDetails: 'LUT/1', legalTemplate: '' };
const milestones = [
  { label: 'Kickoff', percentage: '50', daysFromStart: 0 },
  { label: 'Handover', percentage: '50', daysFromStart: 30 },
];
const form = (over) => ({ totalBudget: '100000', currency: 'INR', clientCountry: 'IN', clientState: 'Karnataka',
  pricingType: 'Fixed Price', startDate: '2026-12-01', ...over });

describe('commercialsHtml', () => {
  it('waits for a budget', () => {
    assert.match(commercialsHtml({ formData: form({ totalBudget: '' }), agencySettings: settings, paymentMilestones: milestones }), /not fully specified/);
  });

  it('charges IGST across states and lists every milestone', () => {
    const html = commercialsHtml({ formData: form(), agencySettings: settings, paymentMilestones: milestones });
    assert.match(html, /IGST @18%/);
    assert.match(html, /Kickoff/);
    assert.match(html, /Handover/);
    assert.match(html, /₹1,18,000|₹118,000/);
  });

  it('zero-rates exports under the LUT and escapes it', () => {
    const html = commercialsHtml({ formData: form({ clientCountry: 'US', clientState: '' }),
      agencySettings: { ...settings, lutDetails: '<b>LUT</b>' }, paymentMilestones: milestones });
    assert.match(html, /Export of Services/);
    assert.match(html, /&lt;b&gt;LUT&lt;\/b&gt;/);
    assert.doesNotMatch(html, /<b>LUT<\/b>/);
  });

  it('escapes milestone labels typed by the user', () => {
    const html = commercialsHtml({ formData: form(), agencySettings: settings,
      paymentMilestones: [{ label: '<img src=x onerror=alert(1)>', percentage: '100', daysFromStart: 0 }] });
    assert.doesNotMatch(html, /<img/);
  });
});

describe('legalTermsHtml', () => {
  it('turns each line into a clause and adds a 14-day validity date', () => {
    const html = legalTermsHtml('IP transfers on payment\n\nWarranty: 30 days', new Date('2026-12-01T00:00:00'));
    assert.equal((html.match(/<li/g) || []).length, 3);
    assert.match(html, /15 December 2026/);
  });
});

describe('buildProposalDocument', () => {
  it('numbers AI sections first, then commercials and legal terms', () => {
    const html = buildProposalDocument({ title: 'Site <rebuild>', agencyName: 'Acme & Co',
      blocks: [{ title: 'Scope', content: 'Build it' }], commercials: '<p>C</p>', legal: '<p>L</p>', year: 2026, renderMarkdown: (md) => `<p>${md}</p>` });
    assert.match(html, /<title>Site &lt;rebuild&gt;<\/title>/);
    assert.match(html, /01<\/span> Scope/);
    assert.match(html, /02<\/span> Commercial Terms/);
    assert.match(html, /03<\/span> Standard Legal Terms/);
    assert.match(html, /© 2026 Acme &amp; Co/);
  });
});

describe('helpers', () => {
  it('escapes HTML and builds safe file names', () => {
    assert.equal(escapeHtml(`<a href="x">'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&lt;/a&gt;');
    assert.equal(fileNameFor('  Website Rebuild: Phase 2! '), 'website-rebuild-phase-2.html');
    assert.equal(fileNameFor('***'), 'proposal-draft.html');
  });
});
