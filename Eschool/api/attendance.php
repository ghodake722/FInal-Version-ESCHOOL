<?php
// api/attendance.php - Federated Attendance Database & Retention Engine Controller
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$action = strtolower($_GET['action'] ?? $_GET['type'] ?? '');

if ($method === 'GET') {

    // 1. Retention Stats (Total DB Records & Expired >12 Months Old)
    if (in_array($action, ['stats', 'retention_stats', 'retention-stats'])) {
        try {
            $totalStmt = $pdo->query("SELECT COUNT(*) AS total FROM attendance");
            $totalRecords = intval($totalStmt->fetchColumn() ?: 0);

            $cutoffDate = date('Y-m-d', strtotime('-12 months'));
            $expiredStmt = $pdo->prepare("SELECT COUNT(*) AS expired FROM attendance WHERE date < ?");
            $expiredStmt->execute([$cutoffDate]);
            $expiredRecords = intval($expiredStmt->fetchColumn() ?: 0);

            echo json_encode([
                'success' => true,
                'totalRecords' => $totalRecords,
                'expiredRecords' => $expiredRecords
            ]);
            exit;
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
            exit;
        }
    }

    // 2. Summary Metrics for Chosen Rolling Month
    if (in_array($action, ['summary', 'attendance_summary', 'attendance-summary'])) {
        $year = intval($_GET['year'] ?? date('Y'));
        $month = intval($_GET['month'] ?? date('n'));
        $pattern = sprintf('%04d-%02d%%', $year, $month);

        try {
            $daysStmt = $pdo->prepare("SELECT COUNT(DISTINCT date) AS active_days FROM attendance WHERE date LIKE ?");
            $daysStmt->execute([$pattern]);
            $totalActiveDays = intval($daysStmt->fetchColumn() ?: 0);

            $presStmt = $pdo->prepare("SELECT COUNT(*) AS presents FROM attendance WHERE date LIKE ? AND LOWER(status) = 'present'");
            $presStmt->execute([$pattern]);
            $totalPresents = intval($presStmt->fetchColumn() ?: 0);

            $absStmt = $pdo->prepare("SELECT COUNT(*) AS absents FROM attendance WHERE date LIKE ? AND LOWER(status) = 'absent'");
            $absStmt->execute([$pattern]);
            $totalAbsents = intval($absStmt->fetchColumn() ?: 0);

            $totStmt = $pdo->prepare("SELECT COUNT(*) AS total FROM attendance WHERE date LIKE ?");
            $totStmt->execute([$pattern]);
            $totalCount = intval($totStmt->fetchColumn() ?: 0);

            $attendanceRate = $totalCount > 0 ? round(($totalPresents / $totalCount) * 100, 1) : 0;

            echo json_encode([
                'success' => true,
                'totalActiveDays' => $totalActiveDays,
                'totalPresents' => $totalPresents,
                'totalAbsents' => $totalAbsents,
                'attendanceRate' => $attendanceRate
            ]);
            exit;
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
            exit;
        }
    }

    // 3. Attendance Logs Accordion Data for Chosen Rolling Month
    if (in_array($action, ['by_month', 'by-month', 'month_logs'])) {
        $year = intval($_GET['year'] ?? date('Y'));
        $month = intval($_GET['month'] ?? date('n'));
        $pattern = sprintf('%04d-%02d%%', $year, $month);

        try {
            $stmt = $pdo->prepare("
                SELECT a.attendance_id, a.date, a.section_id, a.student_id, a.status, a.submitted_at, a.submitted_by,
                       s.first_name, s.father_name, s.surname, s.roll_number, s.mobile_number,
                       sec.grade, sec.section_name
                FROM attendance a
                LEFT JOIN students s ON a.student_id = s.student_id
                LEFT JOIN sections sec ON a.section_id = sec.section_id
                WHERE a.date LIKE ?
                ORDER BY a.date DESC, a.student_id ASC
            ");
            $stmt->execute([$pattern]);
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $dates = [];
            foreach ($rows as $r) {
                $dt = $r['date'];
                if (!isset($dates[$dt])) {
                    $dates[$dt] = [];
                }
                $dates[$dt][] = [
                    'attendance_id' => $r['attendance_id'],
                    'date' => $r['date'],
                    'section_id' => intval($r['section_id']),
                    'student_id' => intval($r['student_id']),
                    'status' => $r['status'] ?? 'unmarked',
                    'submitted_at' => $r['submitted_at'],
                    'submitted_by' => $r['submitted_by'],
                    'first_name' => $r['first_name'] ?? '',
                    'father_name' => $r['father_name'] ?? '--',
                    'surname' => $r['surname'] ?? '',
                    'student_name' => trim(($r['first_name'] ?? '') . ' ' . ($r['surname'] ?? '')),
                    'roll_number' => $r['roll_number'] ?? '',
                    'mobile_number' => $r['mobile_number'] ?? '--',
                    'grade' => $r['grade'] ?? 'Grade 10',
                    'section_name' => $r['section_name'] ?? 'Section A'
                ];
            }

            echo json_encode(['success' => true, 'dates' => $dates]);
            exit;
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
            exit;
        }
    }

    // 4. Default GET: Attendance for Specific Date & Optional Section ID
    $date = $_GET['date'] ?? date('Y-m-d');
    $section_id = intval($_GET['section_id'] ?? 0);

    try {
        if ($section_id > 0) {
            $stmt = $pdo->prepare("
                SELECT a.attendance_id, a.date, a.section_id, a.student_id, a.status, a.submitted_at, a.submitted_by,
                       s.first_name, s.father_name, s.surname, s.roll_number, s.mobile_number
                FROM attendance a
                LEFT JOIN students s ON a.student_id = s.student_id
                WHERE a.date = ? AND a.section_id = ?
            ");
            $stmt->execute([$date, $section_id]);
        } else {
            $stmt = $pdo->prepare("
                SELECT a.attendance_id, a.date, a.section_id, a.student_id, a.status, a.submitted_at, a.submitted_by,
                       s.first_name, s.father_name, s.surname, s.roll_number, s.mobile_number
                FROM attendance a
                LEFT JOIN students s ON a.student_id = s.student_id
                WHERE a.date = ?
            ");
            $stmt->execute([$date]);
        }

        $records = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $formatted = array_map(function($r) {
            return [
                'attendance_id' => $r['attendance_id'],
                'date' => $r['date'],
                'section_id' => intval($r['section_id']),
                'student_id' => intval($r['student_id']),
                'status' => $r['status'] ?? 'unmarked',
                'submitted_at' => $r['submitted_at'],
                'submitted_by' => $r['submitted_by'],
                'first_name' => $r['first_name'] ?? '',
                'father_name' => $r['father_name'] ?? '--',
                'surname' => $r['surname'] ?? '',
                'student_name' => trim(($r['first_name'] ?? '') . ' ' . ($r['surname'] ?? '')),
                'roll_number' => $r['roll_number'] ?? '',
                'mobile_number' => $r['mobile_number'] ?? '--'
            ];
        }, $records);

        echo json_encode(['success' => true, 'data' => $formatted]);
        exit;

    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Database query failed: ' . $e->getMessage()]);
        exit;
    }
}

if ($method === 'POST') {
    $rawInput = file_get_contents('php://input');
    $input = json_decode($rawInput, true);

    // Retention Cleanup Trigger Endpoint
    if (in_array($action, ['cleanup', 'retention_cleanup', 'retention-cleanup'])) {
        try {
            $cutoffDate = date('Y-m-d', strtotime('-12 months'));
            $delStmt = $pdo->prepare("DELETE FROM attendance WHERE date < ?");
            $delStmt->execute([$cutoffDate]);
            $deletedCount = $delStmt->rowCount();

            $totalStmt = $pdo->query("SELECT COUNT(*) FROM attendance");
            $totalRecords = intval($totalStmt->fetchColumn() ?: 0);

            echo json_encode([
                'success' => true,
                'message' => "Purged {$deletedCount} expired attendance records older than 12 months.",
                'deletedCount' => $deletedCount,
                'totalRecords' => $totalRecords
            ]);
            exit;
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
            exit;
        }
    }

    if (!$input) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Invalid JSON input.']);
        exit;
    }

    $date = $input['date'] ?? date('Y-m-d');
    $section_id = intval($input['section_id'] ?? 1);
    $records = $input['records'] ?? [];
    $submitted_by = $input['submitted_by'] ?? 'Class Teacher';
    $submitted_at = date('H:i:s');

    if (empty($records) && isset($input['student_id'])) {
        $records = [$input];
    }

    if (empty($records)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'No attendance records provided.']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            INSERT INTO attendance (date, section_id, student_id, status, submitted_at, submitted_by)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(date, student_id) DO UPDATE SET
                status = excluded.status,
                section_id = excluded.section_id,
                submitted_at = excluded.submitted_at,
                submitted_by = excluded.submitted_by
        ");

        foreach ($records as $st) {
            $student_id = intval($st['student_id'] ?? 0);
            if ($student_id <= 0) continue;
            
            $secId = intval($st['section_id'] ?? $section_id);
            $rawSt = strtolower(trim($st['status'] ?? 'unmarked'));
            if ($rawSt === 'alte') {
                $status = 'late';
            } elseif ($rawSt === 'halfday' || $rawSt === 'half-day') {
                $status = 'half day';
            } else {
                $status = $rawSt;
            }

            $stmt->execute([$date, $secId, $student_id, $status, $submitted_at, $submitted_by]);
        }

        $pdo->commit();

        echo json_encode([
            'success' => true,
            'message' => 'Attendance records saved successfully to database.',
            'date' => $date,
            'section_id' => $section_id,
            'count' => count($records)
        ]);
        exit;

    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Failed to save attendance: ' . $e->getMessage()]);
        exit;
    }
}

http_response_code(405);
echo json_encode(['success' => false, 'error' => 'Method Not Allowed']);
