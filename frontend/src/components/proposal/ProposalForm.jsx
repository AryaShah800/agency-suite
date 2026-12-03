import React from 'react';
import { AlertCircle, AlertTriangle, Loader2, Sparkles } from 'lucide-react';

/** Client, scope, commercial and milestone inputs for the AI proposal generator. */
export default function ProposalForm({
  apiError, onDismissError, formData, setFormData, formErrors, handleInputChange, handleSubmit,
  paymentMilestones, totalPercentage, updateMilestone, removeMilestone, addMilestone, generating,
}) {
  return (
    <>
      {/* API Error Notification */}
      {apiError && (
        <div className="p-3 bg-rust-soft/30 border border-rust/40 rounded-lg flex items-start justify-between gap-2 text-rust text-xs font-medium">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-rust/70 hover:text-rust font-bold text-sm leading-none cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
        {/* Client contact inputs */}
        <div>
          <label className="block text-ink-muted font-semibold mb-1">Client Name *</label>
          <input
            type="text"
            placeholder="e.g. Acme Corporation"
            value={formData.clientName}
            onChange={(e) => handleInputChange('clientName', e.target.value)}
            className={`w-full bg-paper border ${
              formErrors.clientName
                ? 'border-rust ring-1 ring-rust/30 bg-rust-soft/10'
                : 'border-border focus:border-brass'
            } text-ink rounded p-2.5 focus:outline-none transition-all`}
          />
          {formErrors.clientName && (
            <div className="flex items-center gap-1.5 text-rust text-[11px] font-medium mt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{formErrors.clientName}</span>
            </div>
          )}
        </div>
        <div>
          <label className="block text-ink-muted font-semibold mb-1">Client Contact Email *</label>
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="e.g. contact@acme.com"
            value={formData.clientEmail}
            onChange={(e) => handleInputChange('clientEmail', e.target.value)}
            className={`w-full bg-paper border ${formErrors.clientEmail ? 'border-rust ring-1 ring-rust/30' : 'border-border focus:border-brass'} text-ink rounded p-2.5 focus:outline-none transition-all`}
          />
          {formErrors.clientEmail && <p className="mt-1 text-[11px] text-rust">{formErrors.clientEmail}</p>}
          <p className="mt-1 text-[10px] text-ink-muted">The signer must use this address. A typed signature does not verify identity.</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Country</label>
            <select
              value={formData.clientCountry}
              onChange={(e) => handleInputChange('clientCountry', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
            >
              <option value="IN">India (IN)</option>
              <option value="US">United States (US)</option>
              <option value="UK">United Kingdom (UK)</option>
              <option value="AE">United Arab Emirates (AE)</option>
              <option value="SG">Singapore (SG)</option>
              <option value="AU">Australia (AU)</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">State</label>
            <input
              type="text"
              placeholder="e.g. Maharashtra"
              value={formData.clientState}
              onChange={(e) => handleInputChange('clientState', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
              disabled={formData.clientCountry !== 'IN'}
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">GSTIN / VAT ID</label>
            <input
              type="text"
              placeholder="e.g. 29ABCDE1234F1Z5"
              value={formData.clientGstin}
              onChange={(e) => handleInputChange('clientGstin', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
            />
          </div>
        </div>

        {/* Project Scope Textarea */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="block text-ink-muted font-semibold">Project Scope *</label>
            <span
              className={`text-[10px] font-mono ${
                formData.projectScope.length < 30 ? 'text-rust font-semibold' : 'text-forest'
              }`}
            >
              {formData.projectScope.length < 30
                ? `${formData.projectScope.length}/30 min chars`
                : `${formData.projectScope.length} chars`}
            </span>
          </div>
          <textarea
            rows="3"
            placeholder="Describe project objectives and core technical scope (minimum 30 characters)..."
            value={formData.projectScope}
            onChange={(e) => handleInputChange('projectScope', e.target.value)}
            className={`w-full bg-paper border ${
              formErrors.projectScope
                ? 'border-rust ring-1 ring-rust/30 bg-rust-soft/10'
                : 'border-border focus:border-brass'
            } text-ink rounded p-2.5 focus:outline-none transition-all`}
          />
          {formErrors.projectScope && (
            <div className="flex items-center gap-1.5 text-rust text-[11px] font-medium mt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{formErrors.projectScope}</span>
            </div>
          )}
        </div>

        {/* Deliverables */}
        <div>
          <label className="block text-ink-muted font-semibold mb-1">Deliverables</label>
          <textarea
            rows="3"
            placeholder="• Deliverable 1&#10;• Deliverable 2"
            value={formData.deliverables}
            onChange={(e) => handleInputChange('deliverables', e.target.value)}
            className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
          />
        </div>

        {/* Commercial Configuration */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Pricing Model</label>
            <select
              value={formData.pricingType}
              onChange={(e) => handleInputChange('pricingType', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
            >
              <option value="Fixed Price">Fixed Price</option>
              <option value="Time & Material">Time & Material</option>
              <option value="Retainer">Retainer</option>
            </select>
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Currency</label>
            <select
              value={formData.currency}
              onChange={(e) => handleInputChange('currency', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AED">AED</option>
            </select>
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Total Budget (Excl. Tax)</label>
            <input
              type="number"
              placeholder="e.g. 500000"
              value={formData.totalBudget}
              onChange={(e) => handleInputChange('totalBudget', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Est. Start Date</label>
            <input
              type="date"
              value={formData.startDate}
              onChange={(e) => handleInputChange('startDate', e.target.value)}
              className="w-full bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
            />
          </div>
        </div>

        {/* Payment Schedule */}
        <div className="border-t border-border pt-4">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-ink-muted font-semibold">Payment Milestones</label>
            <span
              className={totalPercentage === 100 ? 'text-forest font-semibold' : 'text-rust font-semibold'}
            >
              {totalPercentage}% total
            </span>
          </div>
          <div className="space-y-2">
            {paymentMilestones.map((milestone, index) => (
              <div key={index} className="grid grid-cols-[1fr_58px_20px] gap-2 items-center">
                <input
                  type="text"
                  value={milestone.label}
                  onChange={(e) => updateMilestone(index, 'label', e.target.value)}
                  placeholder="Milestone name"
                  className="min-w-0 bg-paper border border-border text-ink rounded p-2.5 focus:outline-none focus:border-brass"
                />
                <div className="relative" style={{gridColumn: 'span 2'}}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={milestone.percentage}
                    onChange={(e) => updateMilestone(index, 'percentage', e.target.value)}
                    className="w-full bg-paper border border-border text-ink rounded p-2.5 pr-4 focus:outline-none focus:border-brass"
                  />
                  <span className="absolute right-1.5 top-2.5 text-ink-faint text-[10px]">%</span>
                </div>
                <div className="relative" style={{gridColumn: 'span 3'}}>
                  <input
                    type="number"
                    min="0"
                    value={milestone.daysFromStart}
                    onChange={(e) => updateMilestone(index, 'daysFromStart', e.target.value)}
                    className="w-full bg-paper border border-border text-ink rounded p-2.5 pr-10 focus:outline-none focus:border-brass"
                  />
                  <span className="absolute right-1.5 top-2.5 text-ink-faint text-[10px]">Days</span>
                </div>
                {paymentMilestones.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMilestone(index)}
                    className="text-rust hover:text-rust-dark font-bold text-xs cursor-pointer ml-1"
                    title="Remove milestone"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          {formErrors.paymentMilestones && (
            <div className="flex items-center gap-1.5 text-rust text-[11px] font-medium mt-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{formErrors.paymentMilestones}</span>
            </div>
          )}
          <button
            type="button"
            onClick={addMilestone}
            className="mt-2 text-brass-dark font-semibold text-[11px] hover:underline cursor-pointer"
          >
            + Add milestone
          </button>
        </div>

        {/* Exclusions Checklist */}
        <div className="border-t border-border pt-4">
          <label className="block text-ink-muted font-semibold mb-2">Explicitly Exclude (Out of Scope)</label>
          <div className="grid grid-cols-2 gap-2 text-[11px] font-medium text-ink/80">
            {Object.entries(formData.exclusions || {}).map(([key, value]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer p-2 border border-border rounded-md hover:bg-paper transition-colors">
                <input
                  type="checkbox"
                  checked={!!value}
                  onChange={(e) => {
                    setFormData((prev) => ({
                      ...prev,
                      exclusions: { ...(prev.exclusions || {}), [key]: e.target.checked },
                    }));
                  }}
                  className="accent-brass"
                />
                <span>{key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase())}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Submit Button with Active Loading Feedback */}
        <button
          type="submit"
          disabled={generating}
          className={`w-full font-semibold py-2.5 rounded-full shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            generating
              ? 'bg-brass-dark text-white opacity-90 cursor-not-allowed'
              : 'bg-brass hover:bg-brass-dark text-white'
          }`}
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 text-white animate-spin" />
              <span>Synthesizing Proposal with AI...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate Proposal Draft</span>
            </>
          )}
        </button>
      </form>
    </>
  );
}
