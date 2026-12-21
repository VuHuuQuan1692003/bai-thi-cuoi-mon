ALTER TABLE contracts ADD COLUMN status ENUM('draft','processing','rejected','completed','cancelled') NOT NULL DEFAULT 'processing',
 ADD INDEX ix_contract_status(user_id,status);
UPDATE contracts SET status='completed' WHERE signed_at IS NOT NULL;
