import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../components/ui';
import { sanitizeHtml } from '../utils/formatUtils';
import { calculateCommercials } from '../utils/taxMath';
import { buildAiContractRequest } from '../utils/aiRequest';
import { buildProposalDocument, commercialsHtml, fileNameFor, legalTermsHtml, plainText } from '../utils/proposalDocument';
import useAgencyProposalDefaults from '../hooks/useAgencyProposalDefaults';
import AgencySettingsPanel from '../components/proposal/AgencySettingsPanel';
import ProposalForm from '../components/proposal/ProposalForm';
import ProposalToolbar from '../components/proposal/ProposalToolbar';
import { DocumentPreview, DraftingSkeleton, ProposalSections, ReadinessChecklist } from '../components/proposal/ProposalBody';

const htmlToText = (html) => {
  const temp = document.createElement('div');
  temp.innerHTML = html;
  return temp.innerText;
};

export default function AiGenerator() {
  const { toast } = useFeedback();
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    clientName: '',
    clientEmail: '',
    clientCountry: 'IN',
    clientState: '',
    clientGstin: '',
    pricingType: 'Fixed Price',
    currency: 'INR',
    startDate: '',
    totalBudget: '',
    projectScope: '',
    deliverables: '',
    timeline: '',
    paymentTerms: '',
    exclusions: {
      hosting: true,
      thirdPartyLicenses: true,
      dataMigration: true,
      training: true,
      postLaunchSupport: false,
    },
  });

  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState('');

  const [blocks, setBlocks] = useState([]);
  const [proposalTitle, setProposalTitle] = useState('Proposal draft');
  const [reviewNotes, setReviewNotes] = useState([]);
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'document'
  const [showSettings, setShowSettings] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [paymentMilestones, setPaymentMilestones] = useState([
    { label: 'Project initiation', percentage: '40', daysFromStart: 0 },
    { label: 'Core development', percentage: '30', daysFromStart: 30 },
    { label: 'Final delivery & handover', percentage: '30', daysFromStart: 60 },
  ]);

  useEffect(() => {
    const draft = localStorage.getItem('proposal_draft');
    if (!draft) return;
    try {
      const parsed = JSON.parse(draft);
      setProposalTitle(parsed.proposalTitle || 'Proposal draft');
      setBlocks(parsed.blocks || []);
      setReviewNotes(parsed.reviewNotes || []);
    } catch {
      localStorage.removeItem('proposal_draft');
    }
  }, []);

  const { agencySettings, setAgencySettings, settingsLoaded, settingsSaving, saveAgencySettings } =
    useAgencyProposalDefaults(user?.role, setApiError);
  const commercials = useMemo(
    () => commercialsHtml({ formData, agencySettings, paymentMilestones }),
    [formData, agencySettings, paymentMilestones],
  );
  const legal = useMemo(() => legalTermsHtml(agencySettings.legalTemplate), [agencySettings.legalTemplate]);

  const totalPercentage = paymentMilestones.reduce((sum, milestone) => sum + (Number(milestone.percentage) || 0), 0);

  const validateForm = () => {
    const errors = {};
    if (!formData.clientName.trim()) {
      errors.clientName = 'Client or company name is required.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.clientEmail.trim())) {
      errors.clientEmail = 'Enter a valid client contact email.';
    }
    if (!formData.projectScope.trim()) {
      errors.projectScope = 'Project scope is required.';
    } else if (formData.projectScope.trim().length < 30) {
      errors.projectScope = `Project scope must be at least 30 characters (currently ${formData.projectScope.trim().length} chars).`;
    }
    if (totalPercentage !== 100) {
      errors.paymentMilestones = `Milestone percentages must total exactly 100% (currently ${totalPercentage}%).`;
    }
    return errors;
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleFillSample = () => {
    setFormData((prev) => ({
      ...prev,
      clientName: 'FinTech Innovations Pvt Ltd',
      clientEmail: 'client@example.com',
      clientCountry: 'IN',
      clientState: 'Karnataka',
      clientGstin: '29ABCDE1234F1Z5',
      pricingType: 'Fixed Price',
      currency: 'INR',
      startDate: '2026-11-01',
      totalBudget: '450000',
      projectScope:
        'Custom Spring Boot microservices backend and high-performance React dashboard with real-time WebSocket notifications',
      deliverables:
        '• Production Spring Boot REST APIs\n• Real-time STOMP WebSocket feeds\n• Razorpay payment webhook integration\n• OpenPDF GST invoice generator',
      timeline: '6 weeks across 3 agile milestones',
      paymentTerms:
        '40% advance upon contract signing; 30% midway milestone sign-off; 30% final acceptance',
      exclusions: {
        hosting: true,
        thirdPartyLicenses: true,
        dataMigration: true,
        training: true,
        postLaunchSupport: false,
      },
    }));
    setFormErrors({});
    setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    setGenerating(true);

    try {
      const paymentTerms = paymentMilestones
        .filter((milestone) => milestone.label.trim())
        .map((milestone) => `${milestone.percentage}% - ${milestone.label}`)
        .join('; ');
      // Send the fields AiContractRequest declares; the raw form fields were ignored server-side.
      const res = await api.post('/ai/ai-generator', buildAiContractRequest(formData, agencySettings, paymentTerms));
      if (!Array.isArray(res.data.sections) || !res.data.sections.length) {
        throw new Error('The backend is running an older AI endpoint. Restart the Spring Boot backend, then try again.');
      }
      setProposalTitle(res.data.title || 'Proposal draft');
      setBlocks(
        (res.data.sections || []).map((section, index) => ({
          id: `${index}-${section.heading}`,
          title: section.heading,
          content: section.content,
        }))
      );
      setReviewNotes(res.data.reviewNotes || []);
    } catch (err) {
      const validationMap = err.response?.data?.validationErrors;
      const validationMsg = validationMap ? Object.values(validationMap).join(' • ') : null;
      const errorMsg =
        validationMsg || err.response?.data?.message || err.message || 'Unable to generate a proposal draft right now.';
      setApiError(errorMsg);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = () => {
    localStorage.setItem('proposal_draft', JSON.stringify({ proposalTitle, blocks, reviewNotes }));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const buildDocumentHtml = () => buildProposalDocument({
    title: proposalTitle, blocks, agencyName: user?.agencyName, commercials, legal,
  });

  const [publishLoading, setPublishLoading] = useState(false);
  const [publishLink, setPublishLink] = useState('');

  const handlePublish = async () => {
    try {
      setPublishLoading(true);
      const documentHtml = sanitizeHtml(buildDocumentHtml());
      // Ensure milestones have proper defaults for processing
      const milestonesWithDefaults = paymentMilestones.map(m => ({
        ...m,
        daysFromStart: parseInt(m.daysFromStart || '30', 10)
      }));
      const results = calculateCommercials({
        budget: formData.totalBudget,
        clientCountry: formData.clientCountry,
        clientState: formData.clientState,
        agencyState: agencySettings.state,
        isGstRegistered: agencySettings.isGstRegistered,
        startDate: formData.startDate,
        paymentMilestones: milestonesWithDefaults
      });
      // Merge results invoice dates back to milestones for saving
      const finalMilestones = milestonesWithDefaults.map((m, i) => ({
        ...m,
        ...results.invoices[i]
      }));

      const res = await api.post('/proposals/publish', {
        clientName: formData.clientName,
        clientEmail: formData.clientEmail.trim(),
        projectScope: formData.projectScope,
        deliverables: formData.deliverables,
        paymentTerms: formData.paymentTerms,
        totalBudget: results.grandTotal,
        documentHtml,
        paymentMilestonesJson: JSON.stringify(finalMilestones)
      });
      setPublishLink(`${window.location.origin}/portal/share/${res.data.shareToken}`);
    } catch (err) {
      toast(`Could not publish the proposal: ${err.response?.data?.message || err.response?.data?.error || err.message}`, 'error');
    } finally {
      setPublishLoading(false);
    }
  };

  const handleDownload = () => {
    const documentHtml = sanitizeHtml(buildDocumentHtml());

    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([documentHtml], { type: 'text/html' }));
    link.download = fileNameFor(proposalTitle);
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handlePrint = () => {
    window.print();
  };

  const updateMilestone = (index, field, value) => {
    setPaymentMilestones((current) =>
      current.map((milestone, milestoneIndex) =>
        milestoneIndex === index ? { ...milestone, [field]: value } : milestone
      )
    );
    if (formErrors.paymentMilestones) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next.paymentMilestones;
        return next;
      });
    }
  };

  const addMilestone = () => {
    setPaymentMilestones((current) => [...current, { label: '', percentage: '', daysFromStart: 30 }]);
  };

  const removeMilestone = (index) => {
    setPaymentMilestones((current) => current.filter((_, i) => i !== index));
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(plainText(blocks, htmlToText));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBlockContentChange = (index, newContent) => {
    setBlocks((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, content: newContent } : item))
    );
  };

  const handleAddNewSection = () => {
    const newIndex = blocks.length + 1;
    setBlocks((current) => [
      ...current,
      {
        id: `${newIndex}-custom-section`,
        title: 'Additional Terms & Scope',
        content: '<p>Enter custom stipulations, milestone details, or assumptions for this section.</p>',
      },
    ]);
  };

  const handleSaveSettings = async () => {
    if (await saveAgencySettings()) setShowSettings(false);
  };

  const copyPublishLink = () => navigator.clipboard.writeText(publishLink)
    .then(() => toast('Link copied.'), () => toast('Copy is unavailable in this browser.', 'error'));

  const agencyName = user?.agencyName || 'Your Agency';

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-paper">
      <Navbar title="Modular AI Proposal & Scoping Builder" />

      <main className="flex-1 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rail Input Form */}
        <div className="lg:col-span-4 bg-surface border border-border p-5 rounded-lg shadow-xs space-y-4">
          <div className="flex items-center gap-1.5 text-brass-dark font-mono text-[10px] font-bold tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            MODULAR BLOCK-BASED SCOPING ENGINE
          </div>

          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-base text-ink">Contract Parameters</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowSettings(!showSettings)}
                className="text-[11px] font-mono text-ink-muted hover:text-ink flex items-center gap-1 cursor-pointer font-medium px-2 py-1 bg-surface border border-border rounded"
              >
                {showSettings ? 'Hide Config' : 'Agency Config'}
              </button>
              <button
                type="button"
                onClick={handleFillSample}
                className="text-[11px] font-mono text-brass-dark hover:underline flex items-center gap-1 cursor-pointer font-medium"
              >
                Fill Sample
              </button>
            </div>
          </div>

          {showSettings && (
            <AgencySettingsPanel
              canEdit={user?.role === 'OWNER'}
              agencySettings={agencySettings}
              setAgencySettings={setAgencySettings}
              settingsSaving={settingsSaving}
              settingsLoaded={settingsLoaded}
              onSave={handleSaveSettings}
              onClose={() => setShowSettings(false)}
            />
          )}

          <ProposalForm
            apiError={apiError}
            onDismissError={() => setApiError('')}
            formData={formData}
            setFormData={setFormData}
            formErrors={formErrors}
            handleInputChange={handleInputChange}
            handleSubmit={handleSubmit}
            paymentMilestones={paymentMilestones}
            totalPercentage={totalPercentage}
            updateMilestone={updateMilestone}
            removeMilestone={removeMilestone}
            addMilestone={addMilestone}
            generating={generating}
          />
        </div>

        <div className="lg:col-span-8 flex flex-col items-center gap-4">
          <div className="w-full max-w-3xl bg-surface border border-border rounded-lg shadow-sm p-6 md:p-8 relative space-y-6">
            <div className="flex flex-col gap-4 border-b border-border pb-5">
              <ProposalToolbar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                blockCount={blocks.length}
                saved={saved}
                handleSave={handleSave}
                copied={copied}
                handleCopy={handleCopy}
                publishLink={publishLink}
                onCopyLink={copyPublishLink}
                publishLoading={publishLoading}
                handlePublish={handlePublish}
                handleDownload={handleDownload}
                handlePrint={handlePrint}
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] tracking-widest text-brass-dark font-bold">
                    PROPOSAL / SCOPE OF WORK
                  </span>
                  <span className="text-[10px] text-ink-faint">• {agencyName}</span>
                </div>
                <input
                  type="text"
                  value={proposalTitle}
                  onChange={(e) => setProposalTitle(e.target.value)}
                  className="font-display font-bold text-2xl md:text-3xl text-ink bg-transparent border-b border-transparent hover:border-border focus:border-brass focus:outline-none w-full mt-1.5 pb-0.5"
                  placeholder="Enter proposal title..."
                />
                <p className="text-xs text-ink-muted mt-1">A structured working proposal ready for human review and client approval.</p>
              </div>
            </div>

            {generating && <DraftingSkeleton />}
            {!generating && activeTab === 'editor' && (
              <ProposalSections
                blocks={blocks}
                handleBlockContentChange={handleBlockContentChange}
                handleAddNewSection={handleAddNewSection}
                commercials={commercials}
                legal={legal}
              />
            )}
            {!generating && activeTab === 'document' && (
              <DocumentPreview
                proposalTitle={proposalTitle}
                agencyName={agencyName}
                clientName={formData.clientName}
                blocks={blocks}
                commercials={commercials}
                legal={legal}
              />
            )}

            <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between text-[11px] text-ink-muted">
              <span>Full WYSIWYG rich text editor with real bold, italic, headings, lists, undo/redo, and revert.</span>
              <span className="font-mono text-[10px] text-brass-dark">Auto-saves to browser storage</span>
            </div>
          </div>

          <ReadinessChecklist reviewNotes={reviewNotes} />
        </div>
      </main>
    </div>
  );
}
