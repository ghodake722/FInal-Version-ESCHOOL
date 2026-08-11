-- =============================================================================
-- Database: teachers_db
-- Description: Stores teacher profiles, login credentials, and subject assignments.
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `teachers_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `teachers_db`;

DROP TABLE IF EXISTS `teachers`;

CREATE TABLE `teachers` (
  `teacher_id` INT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `official_email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `subject_assigned` VARCHAR(100) NOT NULL,
  `is_class_teacher` TINYINT NOT NULL DEFAULT 1 COMMENT 'Constraint: 0 = Yes, 1 = No',
  PRIMARY KEY (`teacher_id`),
  UNIQUE KEY `uniq_official_email` (`official_email`),
  KEY `idx_is_class_teacher` (`is_class_teacher`),
  KEY `idx_subject_assigned` (`subject_assigned`),
  CONSTRAINT `chk_is_class_teacher` CHECK (`is_class_teacher` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
