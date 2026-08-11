<?php
// api/factory_reset.php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $password = trim($data['password'] ?? '');

    if ($password !== 'ADMINPASSAPS' && $password !== 'admin') {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Invalid master password.']);
        exit;
    }

    try {
        // Clear attendance, students, and reset sections
        $pdo->exec("DELETE FROM attendance_records;");
        $pdo->exec("DELETE FROM students;");
        $pdo->exec("DELETE FROM sections;");
        
        echo json_encode(['success' => true, 'message' => 'Database factory reset completed successfully.']);
        exit;
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Database error: ' . $e->getMessage()]);
        exit;
    }
} else {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
}
?>
