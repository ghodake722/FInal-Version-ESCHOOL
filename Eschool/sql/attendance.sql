-- =============================================================================
-- Database: attendance_db
-- Description: Stores daily student attendance records.
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `attendance_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `attendance_db`;

DROP TABLE IF EXISTS `attendance_records`;

CREATE TABLE `attendance_records` (
  `attendance_id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` INT NOT NULL,
  `section_id` INT NOT NULL,
  `date` DATE NOT NULL,
  `status` ENUM('present', 'absent', 'late', 'half day') NOT NULL,
  PRIMARY KEY (`attendance_id`),
  UNIQUE KEY `uniq_student_date` (`student_id`, `date`),
  KEY `idx_section_date` (`section_id`, `date`),
  KEY `idx_date_status` (`date`, `status`),
  KEY `idx_student_id` (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
