-- =============================================================================
-- Database: sections_db
-- Description: Stores class and section master records.
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `sections_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `sections_db`;

DROP TABLE IF EXISTS `sections`;

CREATE TABLE `sections` (
  `section_id` INT NOT NULL AUTO_INCREMENT,
  `grade` VARCHAR(20) NOT NULL,
  `section_name` VARCHAR(50) NOT NULL,
  PRIMARY KEY (`section_id`),
  UNIQUE KEY `uniq_grade_section` (`grade`, `section_name`),
  KEY `idx_grade` (`grade`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
