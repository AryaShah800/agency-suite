import { useEffect, useState } from 'react';
import api from '../services/api';

export const defaultAgencySettings = {
  state: 'Maharashtra',
  isGstRegistered: true,
  lutDetails: 'LUT/12345/2026-27',
  legalTemplate: `Intellectual Property: All bespoke source code, designs, and assets created under this agreement will be fully transferred to the client upon receipt of final payment.
Revisions & Acceptance: Each milestone includes up to 2 rounds of minor revisions. Additional structural changes will be scoped via a formal Change Request at standard hourly rates.
Payment Terms: Invoices are due within 7 days of issuance. Late payments may accrue a penalty of 1.5% per month.
Warranty: A 30-day bug-fix warranty period commences upon final production deployment for all delivered features.
Confidentiality: Both parties agree to a mutual Non-Disclosure Agreement (NDA) regarding all proprietary business data and trade secrets.
Governing Law & Jurisdiction: This agreement shall be governed by the laws of India, and the courts of Maharashtra shall have exclusive jurisdiction.
Termination: Either party may terminate this agreement with 15 days written notice.
Limitation of Liability: The agency's liability is capped at the total amount paid under this agreement.`
};

const pick = (data) => ({
  state: data.state || defaultAgencySettings.state,
  isGstRegistered: data.isGstRegistered ?? defaultAgencySettings.isGstRegistered,
  lutDetails: data.lutDetails ?? defaultAgencySettings.lutDetails,
  legalTemplate: data.legalTemplate || defaultAgencySettings.legalTemplate,
});

/**
 * Loads the agency's proposal defaults from the server. On an owner's first visit it migrates any
 * settings left in localStorage by older versions. Errors are reported through {@code onError}.
 */
export default function useAgencyProposalDefaults(role, onError) {
  const [agencySettings, setAgencySettings] = useState(defaultAgencySettings);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/agency/proposal-defaults').then(async ({ data }) => {
      let settings = pick(data);
      if (role === 'OWNER' && !data.initialized) {
        const legacy = localStorage.getItem('agency_settings');
        if (legacy) {
          try { settings = { ...settings, ...JSON.parse(legacy) }; } catch { /* use agency defaults */ }
        }
        const saved = await api.patch('/agency/proposal-defaults', settings);
        settings = { ...settings, ...saved.data };
        localStorage.removeItem('agency_settings');
      }
      if (active) { setAgencySettings(settings); setSettingsLoaded(true); }
    }).catch((err) => {
      if (active) {
        onError(err.response?.data?.message || 'Could not load agency proposal defaults.');
        setSettingsLoaded(true);
      }
    });
    return () => { active = false; };
  }, [role, onError]);

  /** Saves the current settings; resolves true on success. */
  const saveAgencySettings = async () => {
    setSettingsSaving(true);
    onError('');
    try {
      const { data } = await api.patch('/agency/proposal-defaults', agencySettings);
      setAgencySettings(pick(data));
      localStorage.removeItem('agency_settings');
      return true;
    } catch (err) {
      onError(err.response?.data?.message || 'Could not save agency proposal defaults.');
      return false;
    } finally {
      setSettingsSaving(false);
    }
  };

  return { agencySettings, setAgencySettings, settingsLoaded, settingsSaving, saveAgencySettings };
}
