ALTER TABLE contracts ADD fee_recorded BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE contracts SET fee_recorded=1 WHERE status<>'draft';
ALTER TABLE signing_invites ADD delivery ENUM('pending','sent','failed') NOT NULL DEFAULT 'pending';
UPDATE signing_invites SET delivery='sent' WHERE sent_at IS NOT NULL;
