import React from 'react';
import { Check, Copy, Download, FileText, Layout, Loader2, Printer, Save, Upload } from 'lucide-react';

/** View switcher plus save, copy, publish, download and print actions for the draft. */
export default function ProposalToolbar({
  activeTab, setActiveTab, blockCount, saved, handleSave, copied, handleCopy,
  publishLink, onCopyLink, publishLoading, handlePublish, handleDownload, handlePrint,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {/* View Switcher: Interactive Blocks vs Full Document */}
      <div className="flex items-center bg-paper border border-border rounded p-0.5 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('editor')}
          className={`px-3 py-1 rounded flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
            activeTab === 'editor'
              ? 'bg-surface text-ink shadow-2xs font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Layout className="w-3.5 h-3.5" />
          <span>Interactive Sections ({blockCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('document')}
          className={`px-3 py-1 rounded flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
            activeTab === 'document'
              ? 'bg-surface text-ink shadow-2xs font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Executive Document View</span>
        </button>
      </div>

      {/* Document Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={handleSave}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-brass text-white text-xs font-semibold hover:bg-brass-dark transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {saved ? 'Saved' : 'Save draft'}
        </button>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-paper border border-border text-xs text-brass-dark font-semibold hover:bg-ink/5 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy text'}
        </button>

        {publishLink ? (
          <div className="flex items-center gap-1">
            <input
              type="text"
              readOnly
              value={publishLink}
              className="bg-paper border border-border text-ink text-xs px-2 py-1 rounded w-48 outline-none"
            />
            <button
              onClick={onCopyLink}
              className="px-2 py-1 bg-brass text-white text-xs rounded hover:bg-brass-dark"
            >
              Copy
            </button>
          </div>
        ) : (
          <button
            onClick={handlePublish}
            disabled={publishLoading || !blockCount}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-brass text-white text-xs font-semibold hover:bg-brass-dark disabled:opacity-40 transition-colors cursor-pointer"
            title="Publish and get shareable link"
          >
            {publishLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Publish
          </button>
        )}

        <button
          onClick={handleDownload}
          disabled={!blockCount}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-paper border border-border text-xs text-brass-dark font-semibold hover:bg-ink/5 disabled:opacity-40 transition-colors cursor-pointer"
          title="Export formatted HTML document"
        >
          <Download className="w-3.5 h-3.5" />
          Download
        </button>

        <button
          onClick={handlePrint}
          disabled={!blockCount}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-paper border border-border text-xs text-brass-dark font-semibold hover:bg-ink/5 disabled:opacity-40 transition-colors cursor-pointer"
          title="Print or Save as PDF"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / PDF
        </button>
      </div>
    </div>
  );
}
