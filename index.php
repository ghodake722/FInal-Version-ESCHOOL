<?php
// index.php - Main routing file

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// 1. API Routing
if (strpos($uri, '/api/') === 0) {
    // Route to corresponding PHP file in api/ folder
    // e.g. /api/auth/login -> api/auth.php (simplification)
    if (strpos($uri, '/api/auth/') === 0 || strpos($uri, '/api/auth') === 0) {
        require __DIR__ . '/api/auth.php';
        exit;
    }
    
    if (strpos($uri, '/api/admin/factory-reset') === 0 || strpos($uri, '/api/admin/ry-reset') === 0) {
        require __DIR__ . '/api/factory_reset.php';
        exit;
    }
    
    // For now, return 404 for unimplemented API endpoints
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'API endpoint not implemented in PHP backend yet: ' . $uri]);
    exit;
}

// 2. Page Routing (Connect all folders seamlessly)
$pageRoutes = [
    '/' => '/public/home.html',
    '/home.html' => '/public/home.html',
    '/login.html' => '/public/login.html',
    '/contact.html' => '/public/contact.html',
    '/terms.html' => '/public/terms.html',
    '/privacy.html' => '/public/privacy.html',
    
    '/admin.html' => '/admin/admin.html',
    '/viewattendence.html' => '/admin/viewattendence.html',
    
    '/teacher.html' => '/teacher/teacher.html'
];

if (array_key_exists($uri, $pageRoutes)) {
    require __DIR__ . $pageRoutes[$uri];
    exit;
}

// 3. Static Files Delivery (CSS, JS, Images)
$filePath = __DIR__ . $uri;
if (file_exists($filePath) && is_file($filePath)) {
    $ext = pathinfo($filePath, PATHINFO_EXTENSION);
    $mimeTypes = [
        'css' => 'text/css',
        'js' => 'application/javascript',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'gif' => 'image/gif',
        'html' => 'text/html'
    ];
    if (array_key_exists($ext, $mimeTypes)) {
        header('Content-Type: ' . $mimeTypes[$ext]);
    }
    readfile($filePath);
    exit;
}

// 4. Fallback 404
http_response_code(404);
echo "404 Not Found";
?>
