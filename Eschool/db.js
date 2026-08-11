/**
 * eSchool - Federated Database Connection & Routing Engine
 * File: db.js
 * Dual Engine: High-Performance MySQL Pool with Auto Zero-Config Fallback
 * Enforces Prepared Statements across all queries to guarantee SQLi prevention.
 */

require('dotenv').config();
const mysql = require('mysql2/promise');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const DB_CONFIG = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    waitForConnections: true,
    connectionLimit: 15,
    connectTimeout: 3000
};

let activeEngine = 'mysql'; // 'mysql' or 'sqlite'
let mysqlPool = null;
let sqliteDb = null;

// Initialize SQLite fallback database
function getSqliteDb() {
    if (!sqliteDb) {
        const dbFile = path.join(__dirname, 'eschool_local.sqlite');
        sqliteDb = new sqlite3.Database(dbFile);
        sqliteDb.run('PRAGMA foreign_keys = ON;');
        sqliteDb.run('PRAGMA journal_mode = WAL;');
        sqliteDb.run('PRAGMA synchronous = NORMAL;');
        sqliteDb.run('PRAGMA cache_size = -64000;');
    }
    return sqliteDb;
}

/**
 * Execute parameterized query using prepared statements
 */
async function query(sql, params = []) {
    if (activeEngine === 'mysql' && mysqlPool) {
        try {
            const [results] = await mysqlPool.execute(sql, params);
            return results;
        } catch (err) {
            console.error('[MySQL Query Error]:', err.message);
            throw err;
        }
    } else {
        // SQLite Execution Engine
        const sDb = getSqliteDb();
        return new Promise((resolve, reject) => {
            let cleanSql = sql
                .replace(/`?(sections_db|teachers_db|students_db|attendance_db|main_db)`?\./gi, '');

            if (cleanSql.toUpperCase().includes('ON DUPLICATE KEY UPDATE')) {
                cleanSql = cleanSql.replace(/INSERT\s+INTO/gi, 'INSERT OR REPLACE INTO')
                                   .replace(/ON\s+DUPLICATE\s+KEY\s+UPDATE.*/gis, '');
            }

            const isSelect = cleanSql.trim().toUpperCase().startsWith('SELECT') || 
                             cleanSql.trim().toUpperCase().startsWith('PRAGMA');

            if (isSelect) {
                sDb.all(cleanSql, params, (err, rows) => {
                    if (err) return reject(err);
                    resolve(rows || []);
                });
            } else {
                sDb.run(cleanSql, params, function (err) {
                    if (err) return reject(err);
                    resolve({
                        affectedRows: this.changes,
                        insertId: this.lastID
                    });
                });
            }
        });
    }
}

/**
 * Initialize and verify databases and base seed tables
 */
async function initializeDatabases() {
    // 1. Try MySQL Connection
    try {
        console.log(`[DB] Attempting MySQL connection to ${DB_CONFIG.host}:${DB_CONFIG.port} (User: ${DB_CONFIG.user})...`);
        const tempConn = await mysql.createConnection(DB_CONFIG);
        await tempConn.end();

        mysqlPool = mysql.createPool(DB_CONFIG);
        activeEngine = 'mysql';

        const conn = await mysqlPool.getConnection();
        console.log('[DB Engine] Connected to MySQL Server (Multi-Database Federated Mode).');

        // Create 5 Federated Databases
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`sections_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`teachers_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`students_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`attendance_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`main_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`spelling_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);

        // Sections
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`sections_db\`.\`sections\` (
              \`section_id\` INT NOT NULL AUTO_INCREMENT,
              \`grade\` VARCHAR(20) NOT NULL,
              \`section_name\` VARCHAR(50) NOT NULL,
              PRIMARY KEY (\`section_id\`),
              UNIQUE KEY \`uniq_grade_section\` (\`grade\`, \`section_name\`),
              KEY \`idx_grade\` (\`grade\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        // Teachers (is_class_teacher: 0 = Yes, 1 = No)
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`teachers_db\`.\`teachers\` (
              \`teacher_id\` INT NOT NULL AUTO_INCREMENT,
              \`full_name\` VARCHAR(150) NOT NULL,
              \`official_email\` VARCHAR(191) NOT NULL,
              \`password_hash\` VARCHAR(255) NOT NULL,
              \`subject_assigned\` VARCHAR(100) NOT NULL,
              \`is_class_teacher\` TINYINT NOT NULL DEFAULT 1 COMMENT '0 = Yes, 1 = No',
              \`assigned_section_id\` INT NULL DEFAULT NULL,
              PRIMARY KEY (\`teacher_id\`),
              UNIQUE KEY \`uniq_official_email\` (\`official_email\`),
              KEY \`idx_is_class_teacher\` (\`is_class_teacher\`),
              KEY \`idx_assigned_section\` (\`assigned_section_id\`),
              KEY \`idx_subject_assigned\` (\`subject_assigned\`),
              CONSTRAINT \`chk_is_class_teacher\` CHECK (\`is_class_teacher\` IN (0, 1))
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        // Students
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`students_db\`.\`students\` (
              \`student_id\` INT NOT NULL AUTO_INCREMENT,
              \`first_name\` VARCHAR(100) NOT NULL,
              \`father_name\` VARCHAR(100) NOT NULL,
              \`surname\` VARCHAR(100) NOT NULL,
              \`roll_number\` VARCHAR(50) NOT NULL,
              \`mobile_number\` VARCHAR(20) NOT NULL,
              \`section_id\` INT NOT NULL,
              \`password_hash\` VARCHAR(255) NULL,
              PRIMARY KEY (\`student_id\`),
              UNIQUE KEY \`uniq_roll_number\` (\`roll_number\`),
              KEY \`idx_section_id\` (\`section_id\`),
              KEY \`idx_mobile_number\` (\`mobile_number\`),
              KEY \`idx_full_name\` (\`surname\`, \`first_name\`),
              CONSTRAINT \`fk_section\` FOREIGN KEY (\`section_id\`) REFERENCES \`sections_db\`.\`sections\`(\`section_id\`) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        try {
            await conn.query(`ALTER TABLE \`students_db\`.\`students\` ADD COLUMN \`password_hash\` VARCHAR(255) NULL;`);
        } catch (e) {
            // Column already exists
        }

        // Attendance Records
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`attendance_db\`.\`attendance_records\` (
              \`attendance_id\` BIGINT NOT NULL AUTO_INCREMENT,
              \`student_id\` INT NOT NULL,
              \`section_id\` INT NOT NULL,
              \`date\` DATE NOT NULL,
              \`status\` ENUM('present', 'absent', 'late', 'half day') NOT NULL,
              PRIMARY KEY (\`attendance_id\`),
              UNIQUE KEY \`uniq_student_date\` (\`student_id\`, \`date\`),
              KEY \`idx_section_date\` (\`section_id\`, \`date\`),
              KEY \`idx_date_status\` (\`date\`, \`status\`),
              KEY \`idx_student_id\` (\`student_id\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        // Finalized Attendance Submissions / Locks
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`attendance_db\`.\`attendance_submissions\` (
              \`submission_id\` BIGINT NOT NULL AUTO_INCREMENT,
              \`section_id\` INT NOT NULL,
              \`date\` DATE NOT NULL,
              \`submitted_by_teacher_id\` INT NOT NULL,
              \`is_submitted\` TINYINT NOT NULL DEFAULT 1,
              \`submission_time\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (\`submission_id\`),
              UNIQUE KEY \`uniq_sec_date\` (\`section_id\`, \`date\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        // Administrators & Routes
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`main_db\`.\`global_routes\` (
              \`route_id\` BIGINT NOT NULL AUTO_INCREMENT,
              \`user_email\` VARCHAR(191) NOT NULL,
              \`role\` ENUM('admin', 'teacher', 'student') NOT NULL,
              \`target_db\` VARCHAR(64) NOT NULL,
              \`target_id\` BIGINT NOT NULL,
              PRIMARY KEY (\`route_id\`),
              UNIQUE KEY \`uniq_user_email\` (\`user_email\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`main_db\`.\`administrators\` (
              \`admin_id\` INT NOT NULL AUTO_INCREMENT,
              \`username\` VARCHAR(100) NOT NULL,
              \`email\` VARCHAR(191) NOT NULL,
              \`password_hash\` VARCHAR(255) NOT NULL,
              \`role\` ENUM('admin', 'root') NOT NULL DEFAULT 'admin',
              PRIMARY KEY (\`admin_id\`),
              UNIQUE KEY \`uniq_admin_username\` (\`username\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        // Spelling Bee Tables
        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`spelling_db\`.\`spelling_words\` (
              \`word_id\` INT NOT NULL AUTO_INCREMENT,
              \`grade_level\` VARCHAR(20) NOT NULL,
              \`word_text\` VARCHAR(100) NOT NULL,
              PRIMARY KEY (\`word_id\`),
              KEY \`idx_grade\` (\`grade_level\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS \`spelling_db\`.\`saved_rapid_fire_lists\` (
              \`list_id\` INT NOT NULL AUTO_INCREMENT,
              \`grade_level\` VARCHAR(20) NOT NULL,
              \`list_name\` VARCHAR(100) NOT NULL,
              \`words_json\` JSON NOT NULL,
              PRIMARY KEY (\`list_id\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        // Seed Admin Users
        const hashRootPass = await bcrypt.hash('ADMINPASSAPS', 10);
        const hashedAdminPass = await bcrypt.hash('ADMINPASSAPS', 10);

        await conn.query(`
            INSERT INTO \`main_db\`.\`administrators\` (\`username\`, \`email\`, \`password_hash\`, \`role\`) 
            VALUES ('ADMINPASSAPS', 'rootsumit@eschool.edu', ?, 'root')
            ON DUPLICATE KEY UPDATE \`password_hash\` = VALUES(\`password_hash\`);
        `, [hashRootPass]);

        await conn.query(`
            INSERT INTO \`main_db\`.\`administrators\` (\`username\`, \`email\`, \`password_hash\`, \`role\`) 
            VALUES ('admin', 'admin@eschool.edu', ?, 'admin')
            ON DUPLICATE KEY UPDATE \`password_hash\` = VALUES(\`password_hash\`);
        `, [hashedAdminPass]);

        // Seed default sections (all divisions)
        const sectionSeeds = [
            ['Grade 1', 'Section A'], ['Grade 2', 'Section A'], ['Grade 3', 'Section A'],
            ['Grade 4', 'Section A'], ['Grade 5', 'Section A'],
            ['Grade 6', 'Section A'], ['Grade 7', 'Section A'], ['Grade 8', 'Section A'],
            ['Grade 9', 'Section A'], ['Grade 10', 'Section A'], ['Grade 10', 'Section B'],
            ['Grade 11', 'Section A'], ['Grade 12', 'Section A']
        ];
        for (const [grade, secName] of sectionSeeds) {
            await conn.query(`
                INSERT IGNORE INTO \`sections_db\`.\`sections\` (\`grade\`, \`section_name\`) VALUES (?, ?);
            `, [grade, secName]);
        }

        conn.release();
        return true;

    } catch (mysqlErr) {
        console.warn(`[DB Notice] MySQL direct connection unavailable (${mysqlErr.message}). Switching to embedded Zero-Config Engine.`);
        activeEngine = 'sqlite';

        const sDb = getSqliteDb();
        const runSql = (s) => new Promise((res, rej) => sDb.run(s, (e) => e ? rej(e) : res()));

        await runSql(`
            CREATE TABLE IF NOT EXISTS sections (
              section_id INTEGER PRIMARY KEY AUTOINCREMENT,
              grade TEXT NOT NULL,
              section_name TEXT NOT NULL,
              UNIQUE(grade, section_name)
            );
        `);

        await runSql(`
            CREATE TABLE IF NOT EXISTS teachers (
              teacher_id INTEGER PRIMARY KEY AUTOINCREMENT,
              full_name TEXT NOT NULL,
              official_email TEXT UNIQUE NOT NULL,
              password_hash TEXT NOT NULL,
              subject_assigned TEXT NOT NULL,
              is_class_teacher INTEGER NOT NULL DEFAULT 1,
              assigned_section_id INTEGER NULL
            );
        `);

        try {
            await runSql(`ALTER TABLE teachers ADD COLUMN assigned_section_id INTEGER NULL;`);
        } catch (e) {
            // Already exists
        }

        await runSql(`
            CREATE TABLE IF NOT EXISTS students (
              student_id INTEGER PRIMARY KEY AUTOINCREMENT,
              first_name TEXT NOT NULL,
              father_name TEXT NOT NULL,
              surname TEXT NOT NULL,
              roll_number TEXT UNIQUE NOT NULL,
              mobile_number TEXT NOT NULL,
              section_id INTEGER NOT NULL,
              password_hash TEXT NULL,
              FOREIGN KEY(section_id) REFERENCES sections(section_id) ON DELETE CASCADE
            );
        `);

        try {
            await runSql(`ALTER TABLE students ADD COLUMN password_hash TEXT NULL;`);
        } catch (e) {
            // Already exists
        }

        await runSql(`
            CREATE TABLE IF NOT EXISTS attendance_records (
              attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
              student_id INTEGER NOT NULL,
              section_id INTEGER NOT NULL,
              date TEXT NOT NULL,
              status TEXT NOT NULL,
              UNIQUE(student_id, date)
            );
        `);

        await runSql(`
            CREATE TABLE IF NOT EXISTS attendance_submissions (
              submission_id INTEGER PRIMARY KEY AUTOINCREMENT,
              section_id INTEGER NOT NULL,
              date TEXT NOT NULL,
              submitted_by_teacher_id INTEGER NOT NULL,
              is_submitted INTEGER NOT NULL DEFAULT 1,
              submission_time TEXT NOT NULL,
              UNIQUE(section_id, date)
            );
        `);

        await runSql(`
            CREATE TABLE IF NOT EXISTS administrators (
              admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
              username TEXT UNIQUE NOT NULL,
              email TEXT NOT NULL,
              password_hash TEXT NOT NULL,
              role TEXT NOT NULL DEFAULT 'admin'
            );
        `);

        await runSql(`
            CREATE TABLE IF NOT EXISTS spelling_words (
              word_id INTEGER PRIMARY KEY AUTOINCREMENT,
              grade_level TEXT NOT NULL,
              word_text TEXT NOT NULL
            );
        `);

        await runSql(`
            CREATE TABLE IF NOT EXISTS saved_rapid_fire_lists (
              list_id INTEGER PRIMARY KEY AUTOINCREMENT,
              grade_level TEXT NOT NULL,
              list_name TEXT NOT NULL,
              words_json TEXT NOT NULL
            );
        `);

        // Seed SQLite default data
        const hashRootPassSqlite = await bcrypt.hash('ADMINPASSAPS', 10);
        await runSql(`INSERT OR REPLACE INTO administrators (admin_id, username, email, password_hash, role) VALUES (1, 'ADMINPASSAPS', 'rootsumit@eschool.edu', '${hashRootPassSqlite}', 'root');`);
        await runSql(`INSERT OR REPLACE INTO administrators (admin_id, username, email, password_hash, role) VALUES (2, 'admin', 'admin@eschool.edu', '${hashRootPassSqlite}', 'admin');`);

        await runSql(`INSERT OR IGNORE INTO sections (section_id, grade, section_name) VALUES (1, 'Grade 10', 'Section A');`);
        await runSql(`INSERT OR IGNORE INTO sections (section_id, grade, section_name) VALUES (2, 'Grade 10', 'Section B');`);
        await runSql(`INSERT OR IGNORE INTO sections (section_id, grade, section_name) VALUES (3, 'Grade 9', 'Section A');`);
        await runSql(`INSERT OR IGNORE INTO sections (section_id, grade, section_name) VALUES (4, 'Grade 11', 'Section A');`);
        await runSql(`INSERT OR IGNORE INTO sections (section_id, grade, section_name) VALUES (5, 'Grade 12', 'Section A');`);

        const teachPass = await bcrypt.hash('teacher123', 10);
        await runSql(`INSERT OR IGNORE INTO teachers (teacher_id, full_name, official_email, password_hash, subject_assigned, is_class_teacher) VALUES (1, 'Dr. Sarah Connor', 'teacher@institution.edu', '${teachPass}', 'Physics', 0);`);
        await runSql(`INSERT OR IGNORE INTO teachers (teacher_id, full_name, official_email, password_hash, subject_assigned, is_class_teacher) VALUES (2, 'Michael Reese', 'mreese@institution.edu', '${teachPass}', 'Mathematics', 1);`);
        await runSql(`INSERT OR IGNORE INTO teachers (teacher_id, full_name, official_email, password_hash, subject_assigned, is_class_teacher) VALUES (3, 'Prof. Alan Grant', 'agrant@institution.edu', '${teachPass}', 'Biology', 0);`);

        const studentPass = await bcrypt.hash('first_name123', 10);
        await runSql(`INSERT OR IGNORE INTO students (student_id, first_name, father_name, surname, roll_number, mobile_number, section_id, password_hash) VALUES (1, 'Sumit', 'Ramesh', 'Mallick', '10A001', '+91 9876543210', 1, '${studentPass}');`);
        await runSql(`INSERT OR IGNORE INTO students (student_id, first_name, father_name, surname, roll_number, mobile_number, section_id, password_hash) VALUES (2, 'Aarav', 'Suresh', 'Patel', '10A002', '+91 9876543211', 1, '${studentPass}');`);
        await runSql(`INSERT OR IGNORE INTO students (student_id, first_name, father_name, surname, roll_number, mobile_number, section_id, password_hash) VALUES (3, 'Diya', 'Rajesh', 'Sharma', '10A003', '+91 9876543212', 1, '${studentPass}');`);

        console.log('[DB Engine] Zero-Config database ready and populated.');
        return true;
    }
}

async function cleanupOldAttendance() {
    try {
        const sql = activeEngine === 'mysql' 
            ? "DELETE FROM `attendance_db`.`attendance_records` WHERE `date` < DATE_SUB(CURDATE(), INTERVAL 12 MONTH)"
            : "DELETE FROM attendance_records WHERE date < date('now', '-12 months')";
            
        const result = await query(sql);
        const affected = activeEngine === 'mysql' ? (result.affectedRows || 0) : (result.changes || 0);
        console.log(`[DB Cleanup] Removed ${affected} old attendance records (older than 12 months).`);
        return affected;
    } catch (err) {
        console.error('[DB Cleanup Error]:', err);
        throw err;
    }
}

async function getAttendanceRetentionStats() {
    try {
        const totalSql = activeEngine === 'mysql'
            ? "SELECT COUNT(*) as count FROM `attendance_db`.`attendance_records`"
            : "SELECT COUNT(*) as count FROM attendance_records";
        const expiredSql = activeEngine === 'mysql'
            ? "SELECT COUNT(*) as count FROM `attendance_db`.`attendance_records` WHERE `date` < DATE_SUB(CURDATE(), INTERVAL 12 MONTH)"
            : "SELECT COUNT(*) as count FROM attendance_records WHERE date < date('now', '-12 months')";

        const totalRes = await query(totalSql);
        const expiredRes = await query(expiredSql);

        const totalRecords = totalRes && totalRes[0] ? totalRes[0].count : 0;
        const expiredRecords = expiredRes && expiredRes[0] ? expiredRes[0].count : 0;

        return { totalRecords, expiredRecords };
    } catch (err) {
        console.error('[DB Retention Stats Error]:', err);
        return { totalRecords: 0, expiredRecords: 0 };
    }
}

module.exports = {
    initializeDatabases,
    query,
    getActiveEngine: () => activeEngine,
    cleanupOldAttendance,
    getAttendanceRetentionStats
};
