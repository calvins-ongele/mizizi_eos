-- ============================================================================
-- PHASE 1: CONTRACT CENTER CORE SCHEMA
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci
-- ============================================================================

-- 1. Main Contract Metadata
CREATE TABLE `contracts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `organization_uuid` CHAR(36) NOT NULL,
  `reference_number` VARCHAR(64) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `contract_type` VARCHAR(100) NOT NULL COMMENT 'e.g., Employment, NDA, Partnership, Service',
  `description` TEXT NULL,
  `owner_user_id` BIGINT UNSIGNED NOT NULL,
  `initiating_organization` VARCHAR(255) NULL,
  
  -- Dual State Machines
  `execution_status` ENUM(
    'draft', 'internal_review', 'ready', 'sent', 'viewed', 
    'partially_signed', 'completed', 'declined', 'revision_requested', 
    'expired', 'voided', 'superseded'
  ) NOT NULL DEFAULT 'draft',
  
  `lifecycle_status` ENUM(
    'not_applicable', 'pending_effectiveness', 'active', 
    'expiring', 'expired', 'renewed', 'terminated', 'suspended'
  ) NOT NULL DEFAULT 'not_applicable',

  -- Dates & Terms
  `effective_date` DATE NULL,
  `expiry_date` DATE NULL,
  `signing_deadline` DATETIME NULL,
  `jurisdiction` VARCHAR(150) NULL,
  `currency` CHAR(3) NULL,
  `contract_value` DECIMAL(18, 2) NULL,
  `confidentiality` ENUM('public', 'internal', 'confidential', 'strictly_confidential') NOT NULL DEFAULT 'confidential',
  `tags` JSON NULL,

  `created_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contracts_uuid` (`uuid`),
  UNIQUE KEY `uq_contracts_org_ref` (`organization_uuid`, `reference_number`),
  KEY `idx_contracts_org_exec_status` (`organization_uuid`, `execution_status`),
  KEY `idx_contracts_org_life_status` (`organization_uuid`, `lifecycle_status`),
  KEY `idx_contracts_expiry` (`expiry_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 2. Contracting Parties (Legal Entities or Individuals entering the agreement)
CREATE TABLE `contract_parties` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `contract_id` BIGINT UNSIGNED NOT NULL,
  `organization_uuid` CHAR(36) NOT NULL,
  `party_type` ENUM('individual', 'company', 'organization', 'internal_org') NOT NULL,
  `legal_name` VARCHAR(255) NOT NULL,
  `registration_number` VARCHAR(100) NULL COMMENT 'Company Reg No. or National ID/Passport',
  `tax_id` VARCHAR(100) NULL,
  `email` VARCHAR(255) NULL,
  `phone` VARCHAR(50) NULL,
  `address` TEXT NULL,
  `is_initiating_party` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contract_parties_uuid` (`uuid`),
  KEY `idx_parties_contract` (`contract_id`),
  CONSTRAINT `fk_parties_contract` FOREIGN KEY (`contract_id`) REFERENCES `contracts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 3. Contract Participants (Human actors interacting with the contract & their roles)
CREATE TABLE `contract_participants` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `contract_id` BIGINT UNSIGNED NOT NULL,
  `party_id` BIGINT UNSIGNED NULL COMMENT 'Nullable for independent witnesses/reviewers',
  `organization_uuid` CHAR(36) NOT NULL,
  `user_id` BIGINT UNSIGNED NULL COMMENT 'Populated if internal/authenticated system user',
  `full_name` VARCHAR(255) NOT NULL,
  `designation` VARCHAR(150) NULL COMMENT 'e.g., Managing Director, HR Manager, Witness',
  `email` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(50) NULL,
  
  -- A participant can hold multiple roles (stored as JSON array of role enums)
  `roles` JSON NOT NULL COMMENT '["initiator","primary_party","counterparty","authorized_signatory","witness","guarantor","approver","reviewer","recipient"]',
  
  `required_assurance_level` TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT '1:Email, 2:OTP, 3:Auth+OTP, 4:IDV, 5:Cert',
  `allowed_signing_methods` JSON NOT NULL COMMENT '["typed","drawn","certificate"]',
  `signing_order` INT UNSIGNED NOT NULL DEFAULT 1,
  
  `participant_status` ENUM(
    'pending', 'invited', 'viewed', 'authenticated', 'signed', 'approved', 'declined', 'expired', 'revoked'
  ) NOT NULL DEFAULT 'pending',

  `created_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contract_participants_uuid` (`uuid`),
  KEY `idx_participants_contract` (`contract_id`),
  KEY `idx_participants_party` (`party_id`),
  KEY `idx_participants_email` (`email`),
  CONSTRAINT `fk_participants_contract` FOREIGN KEY (`contract_id`) REFERENCES `contracts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_participants_party` FOREIGN KEY (`party_id`) REFERENCES `contract_parties` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 4. Contract Documents (Logical container for documents within a contract)
CREATE TABLE `contract_documents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `contract_id` BIGINT UNSIGNED NOT NULL,
  `organization_uuid` CHAR(36) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `source_type` ENUM('upload_pdf', 'upload_docx', 'template') NOT NULL,
  `template_id` BIGINT UNSIGNED NULL,
  `active_version_id` BIGINT UNSIGNED NULL,
  `created_by` BIGINT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contract_documents_uuid` (`uuid`),
  KEY `idx_documents_contract` (`contract_id`),
  CONSTRAINT `fk_documents_contract` FOREIGN KEY (`contract_id`) REFERENCES `contracts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 5. Immutable Document Versions (Source, Working, Signing, Executed)
CREATE TABLE `contract_document_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `document_id` BIGINT UNSIGNED NOT NULL,
  `contract_id` BIGINT UNSIGNED NOT NULL,
  `organization_uuid` CHAR(36) NOT NULL,
  `version_number` INT UNSIGNED NOT NULL,
  `document_stage` ENUM('source', 'working', 'signing', 'executed') NOT NULL,
  
  `storage_driver` ENUM('local', 's3') NOT NULL,
  `storage_path` VARCHAR(512) NOT NULL,
  `original_filename` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(100) NOT NULL,
  `file_size_bytes` BIGINT UNSIGNED NOT NULL,
  `page_count` INT UNSIGNED NULL,
  `sha256_hash` CHAR(64) NOT NULL,
  
  `is_locked` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 once frozen for signing or executed',
  `created_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_doc_versions_uuid` (`uuid`),
  UNIQUE KEY `uq_doc_version_stage` (`document_id`, `version_number`, `document_stage`),
  KEY `idx_doc_versions_contract` (`contract_id`),
  KEY `idx_doc_versions_hash` (`sha256_hash`),
  CONSTRAINT `fk_doc_versions_document` FOREIGN KEY (`document_id`) REFERENCES `contract_documents` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_doc_versions_contract` FOREIGN KEY (`contract_id`) REFERENCES `contracts` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 6. Append-Only Cryptographic Audit Ledger
CREATE TABLE `contract_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `event_uuid` CHAR(36) NOT NULL,
  `contract_id` BIGINT UNSIGNED NOT NULL,
  `organization_uuid` CHAR(36) NOT NULL,
  `sequence_number` BIGINT UNSIGNED NOT NULL COMMENT 'Monotonic per contract (1, 2, 3...)',
  
  `actor_type` ENUM('system_user', 'external_participant', 'system_worker', 'public_verifier') NOT NULL,
  `actor_id` VARCHAR(100) NULL COMMENT 'User ID, Participant UUID, or Worker Name',
  `actor_label` VARCHAR(255) NOT NULL COMMENT 'Human-readable name/email at time of event',
  
  `event_type` VARCHAR(100) NOT NULL COMMENT 'e.g., CONTRACT_CREATED, DOC_FROZEN, OTP_VERIFIED, SIGNATURE_APPLIED',
  `document_version_id` BIGINT UNSIGNED NULL,
  `participant_id` BIGINT UNSIGNED NULL,
  
  `ip_address` VARCHAR(45) NULL,
  `user_agent` VARCHAR(512) NULL,
  `metadata` JSON NULL,
  
  `occurred_at_utc` DATETIME(6) NOT NULL,
  `previous_hash` CHAR(64) NOT NULL COMMENT '64 zeros for sequence_number = 1',
  `event_hash` CHAR(64) NOT NULL COMMENT 'SHA256(previous_hash || canonical_payload)',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contract_events_uuid` (`event_uuid`),
  UNIQUE KEY `uq_contract_events_seq` (`contract_id`, `sequence_number`),
  KEY `idx_contract_events_org` (`organization_uuid`, `contract_id`),
  CONSTRAINT `fk_events_contract` FOREIGN KEY (`contract_id`) REFERENCES `contracts` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================================
-- DB-LEVEL IMMUTABILITY GUARDS (Prevent accidental UPDATE/DELETE on Audit Ledger)
-- ============================================================================
DELIMITER $$

CREATE TRIGGER `trg_contract_events_no_update`
BEFORE UPDATE ON `contract_events`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'SECURITY VIOLATION: contract_events is append-only and cannot be updated.';
END$$

CREATE TRIGGER `trg_contract_events_no_delete`
BEFORE DELETE ON `contract_events`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'SECURITY VIOLATION: contract_events is append-only and cannot be deleted.';
END$$

CREATE TRIGGER `trg_locked_doc_versions_no_update`
BEFORE UPDATE ON `contract_document_versions`
FOR EACH ROW
BEGIN
  IF OLD.is_locked = 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'SECURITY VIOLATION: Locked contract_document_versions cannot be modified.';
  END IF;
END$$

DELIMITER ;