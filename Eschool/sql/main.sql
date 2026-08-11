-- =============================================================================
-- Database: main_db (Central Communicator & Routing Hub)
-- Description: Central directory, user routing, and cross-database query aggregation.
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `main_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `main_db`;

-- -----------------------------------------------------------------------------
-- Table: global_routes
-- Fast indexed routing table mapping users to target databases and entity IDs.
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS `global_routes`;

CREATE TABLE `global_routes` (
  `route_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_email` VARCHAR(191) NOT NULL,
  `role` ENUM('admin', 'teacher', 'student') NOT NULL,
  `target_db` VARCHAR(64) NOT NULL,
  `target_id` BIGINT NOT NULL,
  PRIMARY KEY (`route_id`),
  UNIQUE KEY `uniq_user_email` (`user_email`),
  KEY `idx_role_target` (`role`, `target_db`, `target_id`),
  KEY `idx_target_lookup` (`target_db`, `target_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Cross-Database Views (MySQL / MariaDB Federated Query Support)
-- =============================================================================

-- View 1: Complete Student Roster with Section and Grade details
CREATE OR REPLACE VIEW `vw_student_roster` AS
SELECT 
  s.`student_id`,
  s.`first_name`,
  s.`father_name`,
  s.`surname`,
  CONCAT(s.`first_name`, ' ', s.`surname`) AS `full_name`,
  s.`roll_number`,
  s.`mobile_number`,
  s.`section_id`,
  sec.`grade`,
  sec.`section_name`
FROM `students_db`.`students` s
LEFT JOIN `sections_db`.`sections` sec 
  ON s.`section_id` = sec.`section_id`;

-- View 2: Detailed Daily Attendance Aggregation across all databases
CREATE OR REPLACE VIEW `vw_complete_attendance` AS
SELECT 
  a.`attendance_id`,
  a.`date`,
  a.`status`,
  s.`student_id`,
  s.`roll_number`,
  s.`first_name`,
  s.`father_name`,
  s.`surname`,
  CONCAT(s.`first_name`, ' ', s.`surname`) AS `student_name`,
  sec.`section_id`,
  sec.`grade`,
  sec.`section_name`
FROM `attendance_db`.`attendance_records` a
JOIN `students_db`.`students` s 
  ON a.`student_id` = s.`student_id`
JOIN `sections_db`.`sections` sec 
  ON a.`section_id` = sec.`section_id`;

-- =============================================================================
-- High-Performance Stored Procedures
-- =============================================================================

DELIMITER $$

-- Procedure 1: Resolve user login route instantly
DROP PROCEDURE IF EXISTS `sp_ResolveUserRoute`$$
CREATE PROCEDURE `sp_ResolveUserRoute`(
  IN p_user_email VARCHAR(191)
)
BEGIN
  SELECT 
    `route_id`,
    `user_email`,
    `role`,
    `target_db`,
    `target_id`
  FROM `main_db`.`global_routes`
  WHERE `user_email` = p_user_email
  LIMIT 1;
END$$

-- Procedure 2: Retrieve daily attendance sheet for a specific section
DROP PROCEDURE IF EXISTS `sp_GetSectionAttendanceByDate`$$
CREATE PROCEDURE `sp_GetSectionAttendanceByDate`(
  IN p_section_id INT,
  IN p_attendance_date DATE
)
BEGIN
  SELECT 
    s.`student_id`,
    s.`roll_number`,
    s.`first_name`,
    s.`father_name`,
    s.`surname`,
    COALESCE(a.`status`, 'absent') AS `attendance_status`,
    a.`attendance_id`
  FROM `students_db`.`students` s
  LEFT JOIN `attendance_db`.`attendance_records` a 
    ON s.`student_id` = a.`student_id` 
   AND a.`date` = p_attendance_date
  WHERE s.`section_id` = p_section_id
  ORDER BY s.`roll_number` ASC;
END$$

-- Procedure 3: Retrieve complete attendance history for a student
DROP PROCEDURE IF EXISTS `sp_GetStudentAttendanceReport`$$
CREATE PROCEDURE `sp_GetStudentAttendanceReport`(
  IN p_student_id INT,
  IN p_start_date DATE,
  IN p_end_date DATE
)
BEGIN
  SELECT 
    a.`attendance_id`,
    a.`date`,
    a.`status`,
    sec.`grade`,
    sec.`section_name`
  FROM `attendance_db`.`attendance_records` a
  JOIN `sections_db`.`sections` sec 
    ON a.`section_id` = sec.`section_id`
  WHERE a.`student_id` = p_student_id
    AND a.`date` BETWEEN p_start_date AND p_end_date
  ORDER BY a.`date` DESC;
END$$

DELIMITER ;
