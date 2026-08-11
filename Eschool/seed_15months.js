/**
 * eSchool - Standalone Direct Database Seed Runner Script
 * File: scripts/seed_15months.js
 * 
 * Directly seeds SQLite / MySQL database with:
 * - 5 Distinct Sections (Section 7-A through 7-E)
 * - 5 Unique Class Teachers
 * - 50 Enrolled Students (10 per section)
 * - 15 Months of Daily Attendance Logs (~22,500 direct database records)
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const db = require('../db');

async function runSeed() {
    console.log('================================================================');
    console.log(' Starting Standalone Direct Database Seeding Protocol');
    console.log('================================================================');

    await db.initializeDatabases();
    const passHash = await bcrypt.hash('teacher123', 10);
    const studentPassHash = await bcrypt.hash('student123', 10);

    // 1. Seed 5 Sections (Grade 7)
    const sections = [
        { section_id: 101, grade: 'Grade 7', section_name: 'Section 7-A' },
        { section_id: 102, grade: 'Grade 7', section_name: 'Section 7-B' },
        { section_id: 103, grade: 'Grade 7', section_name: 'Section 7-C' },
        { section_id: 104, grade: 'Grade 7', section_name: 'Section 7-D' },
        { section_id: 105, grade: 'Grade 7', section_name: 'Section 7-E' }
    ];

    console.log('[Seed] Inserting 5 distinct sections...');
    for (const sec of sections) {
        await db.query(
            `INSERT OR REPLACE INTO sections (section_id, grade, section_name) VALUES (?, ?, ?);`,
            [sec.section_id, sec.grade, sec.section_name]
        );
    }

    // 2. Seed 5 Class Teachers (1 per section)
    const teachers = [
        { teacher_id: 101, full_name: 'Dr. Evelyn Vance', official_email: 'evance@eschool.edu', subject_assigned: 'Mathematics', is_class_teacher: 0, section_id: 101 },
        { teacher_id: 102, full_name: 'Prof. Robert Langdon', official_email: 'rlangdon@eschool.edu', subject_assigned: 'History', is_class_teacher: 0, section_id: 102 },
        { teacher_id: 103, full_name: 'Dr. Henry Wu', official_email: 'hwu@eschool.edu', subject_assigned: 'Biology', is_class_teacher: 0, section_id: 103 },
        { teacher_id: 104, full_name: 'Prof. Minerva McGonagall', official_email: 'mmcgonagall@eschool.edu', subject_assigned: 'English Literature', is_class_teacher: 0, section_id: 104 },
        { teacher_id: 105, full_name: 'Dr. Charles Xavier', official_email: 'cxavier@eschool.edu', subject_assigned: 'Physics', is_class_teacher: 0, section_id: 105 }
    ];

    console.log('[Seed] Inserting 5 unique class teachers...');
    for (const t of teachers) {
        await db.query(
            `INSERT OR REPLACE INTO teachers (teacher_id, full_name, official_email, password_hash, subject_assigned, is_class_teacher) VALUES (?, ?, ?, ?, ?, ?);`,
            [t.teacher_id, t.full_name, t.official_email, passHash, t.subject_assigned, t.is_class_teacher]
        );
    }

    // 3. Seed 50 Students (10 per section)
    const studentNames = [
        { first: 'Liam', last: 'Smith' }, { first: 'Olivia', last: 'Johnson' },
        { first: 'Noah', last: 'Williams' }, { first: 'Emma', last: 'Brown' },
        { first: 'Oliver', last: 'Jones' }, { first: 'Charlotte', last: 'Garcia' },
        { first: 'Elijah', last: 'Miller' }, { first: 'Amelia', last: 'Davis' },
        { first: 'James', last: 'Rodriguez' }, { first: 'Sophia', last: 'Martinez' }
    ];

    const allStudents = [];
    let studentIdCounter = 101;

    console.log('[Seed] Inserting 50 students across 5 sections...');
    for (let secIdx = 0; secIdx < sections.length; secIdx++) {
        const sec = sections[secIdx];
        const secLetter = String.fromCharCode(65 + secIdx); // A, B, C, D, E

        for (let i = 0; i < 10; i++) {
            const name = studentNames[i];
            const rollNumber = `7${secLetter}${String(i + 1).padStart(3, '0')}`;
            const studentId = studentIdCounter++;

            const studentObj = {
                student_id: studentId,
                first_name: name.first,
                father_name: 'Parent',
                surname: `${name.last}-${secLetter}`,
                roll_number: rollNumber,
                mobile_number: `+91 987${secIdx}${i}0123`,
                section_id: sec.section_id
            };

            await db.query(
                `INSERT OR REPLACE INTO students (student_id, first_name, father_name, surname, roll_number, mobile_number, section_id, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
                [studentObj.student_id, studentObj.first_name, studentObj.father_name, studentObj.surname, studentObj.roll_number, studentObj.mobile_number, studentObj.section_id, studentPassHash]
            );

            allStudents.push(studentObj);
        }
    }

    // 4. Generate 15 Months of Historical Daily Attendance Records
    console.log('[Seed] Generating 15 months of daily historical attendance records...');
    const today = new Date();
    const startDate = new Date();
    startDate.setMonth(today.getMonth() - 15); // 15 Months ago

    const statusOptions = ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Absent', 'Late', 'Excused'];
    const sqlStatements = [];
    let totalRecordsCount = 0;

    await db.query('BEGIN TRANSACTION;');

    const curr = new Date(startDate);
    while (curr <= today) {
        const dayOfWeek = curr.getDay();
        // Exclude Saturday (6) and Sunday (0)
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
            const dateStr = curr.toISOString().split('T')[0];

            for (const st of allStudents) {
                // Deterministic pseudo-random status generation
                const seedVal = (st.student_id * 17 + curr.getDate() * 3 + curr.getMonth() * 7) % statusOptions.length;
                const status = statusOptions[seedVal];

                await db.query(
                    `INSERT OR REPLACE INTO attendance_records (student_id, section_id, date, status) VALUES (?, ?, ?, ?);`,
                    [st.student_id, st.section_id, dateStr, status]
                );

                sqlStatements.push(`INSERT OR REPLACE INTO attendance_records (student_id, section_id, date, status) VALUES (${st.student_id}, ${st.section_id}, '${dateStr}', '${status}');`);
                totalRecordsCount++;
            }
        }
        curr.setDate(curr.getDate() + 1);
    }

    await db.query('COMMIT;');

    // Export pure SQL file sql/seed.sql
    const sqlDir = path.join(__dirname, '..', 'sql');
    if (!fs.existsSync(sqlDir)) {
        fs.mkdirSync(sqlDir, { recursive: true });
    }
    const sqlFilePath = path.join(sqlDir, 'seed.sql');
    fs.writeFileSync(sqlFilePath, sqlStatements.join('\n'), 'utf8');

    console.log('================================================================');
    console.log(`[Seed Complete] Successfully inserted ${totalRecordsCount} daily attendance records!`);
    console.log(`[Export Complete] Generated standalone SQL file at sql/seed.sql`);
    console.log('================================================================');
    process.exit(0);
}

runSeed().catch(err => {
    console.error('[Seed Failure]:', err);
    process.exit(1);
});
