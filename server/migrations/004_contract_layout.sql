ALTER TABLE contracts
 ADD COLUMN code VARCHAR(64) NULL,
 ADD COLUMN contract_type VARCHAR(80) NULL,
 ADD COLUMN parties JSON NULL,
 ADD UNIQUE KEY uq_contract_code (user_id, code);

ALTER TABLE documents ADD COLUMN placements JSON NULL;
