ALTER TABLE contracts
 MODIFY status ENUM('draft','processing','rejected','completed','cancelled','expired') NOT NULL DEFAULT 'processing',
 ADD deadline DATETIME NULL, ADD stop_reason VARCHAR(500), ADD stopped_by BIGINT UNSIGNED,
 ADD stopped_at DATETIME, ADD previous_id BIGINT UNSIGNED,
 ADD FOREIGN KEY(stopped_by) REFERENCES users(id),
 ADD FOREIGN KEY(previous_id) REFERENCES contracts(id),
 ADD INDEX ix_due(status,deadline);
CREATE TABLE contract_events (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 contract_id BIGINT UNSIGNED NOT NULL, actor_id BIGINT UNSIGNED,
 action VARCHAR(40) NOT NULL, detail VARCHAR(500),
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(contract_id) REFERENCES contracts(id),
 FOREIGN KEY(actor_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
