-- The contract-signing tables from V1 never had an API, service or UI: proposals
-- carry the client's acceptance record (signature_name, signature_hash, contract_pdf).
-- Drop them so the schema only describes features the application implements.
DROP TABLE IF EXISTS signature_events;
DROP TABLE IF EXISTS contract_amendments;
DROP TABLE IF EXISTS contract_audit_events;
DROP TABLE IF EXISTS contract_signers;
DROP TABLE IF EXISTS contract_versions;
DROP TABLE IF EXISTS contracts;
