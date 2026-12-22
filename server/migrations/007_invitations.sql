ALTER TABLE users ADD pending_activation BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE signing_parties (
 contract_id BIGINT UNSIGNED NOT NULL,
 party_index TINYINT UNSIGNED NOT NULL,
 user_id BIGINT UNSIGNED NOT NULL,
 strokes JSON,
 signed_at DATETIME,
 PRIMARY KEY(contract_id, party_index),
 FOREIGN KEY(contract_id) REFERENCES contracts(id),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE signing_invites (
 contract_id BIGINT UNSIGNED NOT NULL,
 user_id BIGINT UNSIGNED NOT NULL,
 link_hash CHAR(64),
 password_hash CHAR(64),
 expires_at DATETIME,
 sent_at DATETIME,
 PRIMARY KEY(contract_id,user_id),
 FOREIGN KEY(contract_id) REFERENCES contracts(id),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
