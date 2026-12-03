import React from 'react';
import { AlertTriangle, CircleCheck, Plus, Sparkles } from 'lucide-react';
import ProposalSectionEditor from '../ProposalSectionEditor';
import { formatMarkdownToHtml, sanitizeHtml } from '../../utils/formatUtils';

/** Placeholder sections shown while the AI drafts the proposal. */
export function DraftingSkeleton() {
  return (
    <div className="space-y-5 py-4">
      <div className="bg-brass-soft/30 border border-brass/40 rounded-lg p-5 flex items-center gap-3.5 shadow-xs">
        <div className="w-9 h-9 rounded-full bg-brass/20 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5 text-brass-dark animate-spin" />
        </div>
        <div>
          <h4 className="font-display font-bold text-sm text-ink flex items-center gap-2">
            <span>Gemini AI Engine is Drafting Proposal</span>
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brass opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-brass-dark"></span>
            </span>
          </h4>
          <p className="text-xs text-ink-muted mt-0.5">
            Synthesizing requirements, structured deliverables, payment milestones, and statutory GST stipulations...
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {[
          { title: 'Objectives and scope' },
          { title: 'Deliverables' },
          { title: 'Timeline and milestones' },
          { title: 'Commercial terms' },
        ].map((item, i) => (
          <div key={i} className="border border-border rounded-lg p-4 bg-paper/40 space-y-2.5 animate-pulse">
            <div className="flex items-center gap-2 border-b border-border/50 pb-2">
              <span className="font-mono text-xs text-brass-dark">0{i + 1}</span>
              <span className="font-display font-semibold text-xs text-ink/70">{item.title}</span>
            </div>
            <div className="space-y-2 pt-1">
              <div className="h-3 bg-border/70 rounded w-full" />
              <div className="h-3 bg-border/60 rounded w-11/12" />
              <div className="h-3 bg-border/40 rounded w-3/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Editable AI sections followed by the computed commercial terms and the legal template (read only). */
export function ProposalSections({ blocks, handleBlockContentChange, handleAddNewSection, commercials, legal }) {
  return (
    <div className="space-y-5">
      {blocks.map((block, idx) => (
        <ProposalSectionEditor
          key={block.id || idx}
          block={block}
          index={idx}
          onChange={(newContent) => handleBlockContentChange(idx, newContent)}
        />
      ))}

      {blocks.length > 0 && (
        <>
          <button
            type="button"
            onClick={handleAddNewSection}
            className="w-full py-2.5 border border-dashed border-border hover:border-brass/70 rounded-lg text-xs font-semibold text-brass-dark hover:bg-brass-soft/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Custom Section Block</span>
          </button>

          {/* Computed Commercial Terms Block (Read Only) */}
          <div className="bg-paper border border-border rounded-lg p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-border/50">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-brass/20 text-brass-dark font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  {String(blocks.length + 1).padStart(2, '0')}
                </span>
                <h3 className="font-display font-bold text-sm text-ink">Commercial Terms & Payment Schedule</h3>
              </div>
              <span className="text-[10px] font-mono text-ink-muted bg-ink/5 px-2 py-0.5 rounded">AUTO-COMPUTED</span>
            </div>
            <div
              className="text-sm text-ink/90 leading-relaxed wysiwyg-editor"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(commercials) }}
            />
          </div>

          {/* Standard Legal Terms Block (Read Only) */}
          <div className="bg-paper border border-border rounded-lg p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-border/50">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-brass/20 text-brass-dark font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  {String(blocks.length + 2).padStart(2, '0')}
                </span>
                <h3 className="font-display font-bold text-sm text-ink">Standard Legal Terms</h3>
              </div>
              <span className="text-[10px] font-mono text-ink-muted bg-ink/5 px-2 py-0.5 rounded">TEMPLATE</span>
            </div>
            <div
              className="text-sm text-ink/90 leading-relaxed wysiwyg-editor"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(legal) }}
            />
          </div>
        </>
      )}

      {!blocks.length && (
        <div className="p-10 rounded-lg bg-paper border border-dashed border-border text-center text-sm text-ink-muted space-y-2">
          <p className="font-semibold text-ink">No proposal sections generated yet.</p>
          <p className="text-xs">
            Fill out the parameters on the left and click <strong>Generate Proposal Draft</strong> to create an editable scope.
          </p>
        </div>
      )}
    </div>
  );
}

/** Read-only preview of the document the client will receive. */
export function DocumentPreview({ proposalTitle, agencyName, clientName, blocks, commercials, legal }) {
  return (
    <div className="bg-paper/40 border border-border rounded-lg p-6 md:p-8 space-y-8 font-sans">
      <div className="border-b border-border pb-4">
        <span className="font-mono text-[10px] uppercase tracking-wider text-brass-dark font-bold">
          Official Document Preview
        </span>
        <h2 className="font-display font-bold text-2xl text-ink mt-1">{proposalTitle}</h2>
        <p className="text-xs text-ink-muted">Prepared by {agencyName} for {clientName || 'Client'}</p>
      </div>

      <div className="space-y-6">
        {blocks.map((block, idx) => (
          <div key={block.id || idx} className="space-y-2">
            <h3 className="font-display font-bold text-base text-ink flex items-center gap-2 border-b border-border/50 pb-1">
              <span className="font-mono text-xs text-brass-dark">{String(idx + 1).padStart(2, '0')}</span>
              {block.title}
            </h3>
            <div
              className="text-sm text-ink/90 leading-relaxed wysiwyg-editor"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatMarkdownToHtml(block.content)) }}
            />
          </div>
        ))}

        {blocks.length > 0 && (
          <>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-base text-ink flex items-center gap-2 border-b border-border/50 pb-1">
                <span className="font-mono text-xs text-brass-dark">{String(blocks.length + 1).padStart(2, '0')}</span>
                Commercial Terms & Payment Schedule
              </h3>
              <div
                className="text-sm text-ink/90 leading-relaxed wysiwyg-editor"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(commercials) }}
              />
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-base text-ink flex items-center gap-2 border-b border-border/50 pb-1">
                <span className="font-mono text-xs text-brass-dark">{String(blocks.length + 2).padStart(2, '0')}</span>
                Standard Legal Terms
              </h3>
              <div
                className="text-sm text-ink/90 leading-relaxed wysiwyg-editor"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(legal) }}
              />
            </div>
          </>
        )}
        {!blocks.length && (
          <p className="text-xs text-ink-faint italic">No sections to display in document preview.</p>
        )}
      </div>
    </div>
  );
}

const DEFAULT_CHECKS = [
  'Confirm scope, timeline, milestones, and deliverables.',
  'Verify statutory GST rates and state Place of Supply code.',
  'Ensure payment milestone percentages total exactly 100%.',
];

/** The AI's review notes, or a default checklist before a draft exists. */
export function ReadinessChecklist({ reviewNotes }) {
  return (
    <div className="w-full max-w-3xl bg-surface border border-border rounded-lg p-5 flex flex-col md:flex-row md:items-start gap-5 shadow-xs">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <AlertTriangle className="w-4 h-4 text-brass-dark" />
          <h3 className="font-display font-bold text-base text-ink">Proposal Readiness Checklist</h3>
        </div>
        <p className="text-xs text-ink-muted">
          Internal checks and compliance items to confirm prior to dispatching to client.
        </p>
      </div>
      <ul className="flex-1 space-y-2 text-xs text-ink-muted">
        {(reviewNotes.length ? reviewNotes : DEFAULT_CHECKS).map((note, index) => (
          <li key={index} className="flex gap-2 items-start">
            <CircleCheck className="w-3.5 h-3.5 text-forest shrink-0 mt-0.5" />
            <span>{note}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
