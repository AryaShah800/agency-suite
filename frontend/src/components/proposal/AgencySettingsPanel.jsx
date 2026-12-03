import React from 'react';

/** Agency-wide proposal defaults (state, GST, LUT, legal clauses). Only the owner can change them. */
export default function AgencySettingsPanel({ canEdit, agencySettings, setAgencySettings, settingsSaving, settingsLoaded, onSave, onClose }) {
  return (
    <div className="p-4 bg-paper/60 border border-border rounded-lg space-y-3 text-xs mb-4">
      <div className="flex items-center justify-between pb-2 border-b border-border/50">
        <span className="font-semibold text-ink">Agency Default Profile</span>
        {canEdit ? (
          <button type="button" disabled={settingsSaving || !settingsLoaded} className="text-brass-dark disabled:opacity-50" onClick={onSave}>
            {settingsSaving ? 'Saving…' : 'Save & Close'}
          </button>
        ) : (
          <button type="button" className="text-ink-muted" onClick={onClose}>Close</button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-ink-muted font-semibold mb-1">Base State</label>
          <input disabled={!canEdit}
            type="text"
            value={agencySettings.state}
            onChange={(e) => setAgencySettings(s => ({...s, state: e.target.value}))}
            className="w-full bg-paper border border-border rounded p-2"
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="flex items-center gap-2 cursor-pointer p-2 border border-border rounded bg-paper">
            <input disabled={!canEdit}
              type="checkbox"
              checked={agencySettings.isGstRegistered}
              onChange={(e) => setAgencySettings(s => ({...s, isGstRegistered: e.target.checked}))}
              className="accent-brass"
            />
            <span className="font-medium text-ink/90">GST Registered</span>
          </label>
        </div>
      </div>
      <div>
        <label className="block text-ink-muted font-semibold mb-1">LUT Ref (For Exports)</label>
        <input disabled={!canEdit}
          type="text"
          value={agencySettings.lutDetails}
          onChange={(e) => setAgencySettings(s => ({...s, lutDetails: e.target.value}))}
          className="w-full bg-paper border border-border rounded p-2"
        />
      </div>
      <div>
        <label className="block text-ink-muted font-semibold mb-1">Legal Clauses Template (One-time Setup)</label>
        <textarea disabled={!canEdit}
          value={agencySettings.legalTemplate}
          onChange={(e) => setAgencySettings(s => ({...s, legalTemplate: e.target.value}))}
          rows={6}
          className="w-full bg-paper border border-border rounded p-2 font-mono text-[10px]"
        />
      </div>
    </div>
  );
}
