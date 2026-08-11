-- =============================================================================
-- Database: students_db
-- Description: Stores student personal details and section assignments.
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `students_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `students_db`;

DROP TABLE IF EXISTS `students`;

CREATE TABLE `students` (
  `student_id` INT NOT NULL AUTO_INCREMENT,
  `first_name` VARCHAR(100) NOT NULL,
  `father_name` VARCHAR(100) NOT NULL,
  `surname` VARCHAR(100) NOT NULL,
  `roll_number` VARCHAR(50) NOT NULL,
  `mobile_number` VARCHAR(20) NOT NULL,
  `section_id` INT NOT NULL,
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `uniq_roll_number` (`roll_number`),
  KEY `idx_section_id` (`section_id`),
  KEY `idx_mobile_number` (`mobile_number`),
  KEY `idx_full_name` (`surname`, `first_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
