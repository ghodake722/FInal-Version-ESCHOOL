<?php
// config/db.php

$dbPath = __DIR__ . '/../eschool_local.sqlite';

try {
    $pdo = new PDO("sqlite:" . $dbPath);
    // Set errormode to exceptions
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    // Set default fetch mode to associative array
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    // Initialize attendance table if it does not exist
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS attendance (
            attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            section_id INTEGER NOT NULL,
            student_id INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'unmarked',
            submitted_at TEXT,
            submitted_by TEXT,
            UNIQUE(date, student_id)
        );
    ");
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}
?>
