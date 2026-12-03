-- Proposals now reference their client row instead of being matched to it by company name at conversion time.
ALTER TABLE proposals ADD COLUMN client_id BIGINT REFERENCES clients(id) ON DELETE SET NULL;
CREATE INDEX idx_proposals_client_id ON proposals(client_id);

-- Backfill: link existing proposals whose client name matches exactly one client in the same agency.
UPDATE proposals p
SET client_id = c.id
FROM clients c
WHERE c.agency_id = p.agency_id
  AND LOWER(c.company_name) = LOWER(p.client_name)
  AND (SELECT COUNT(*) FROM clients c2
       WHERE c2.agency_id = p.agency_id AND LOWER(c2.company_name) = LOWER(p.client_name)) = 1;

-- GST service classification for each invoice line (SAC 998314 = IT design and development).
ALTER TABLE invoice_line_items ADD COLUMN sac_code VARCHAR(16) NOT NULL DEFAULT 'SAC_998314';
ALTER TABLE invoice_line_items ADD CONSTRAINT chk_invoice_line_items_sac_code
    CHECK (sac_code IN ('SAC_998313', 'SAC_998314', 'SAC_998315'));
