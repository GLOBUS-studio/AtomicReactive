<?php
require_once __DIR__ . '/AtomicReact.php';
require_once __DIR__ . '/php-handlers.php';
require_once __DIR__ . '/auth.php';

// Проверка метода запроса
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('HTTP/1.1 405 Method Not Allowed');
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

// Проверка авторизации - безопасность по умолчанию
$requiresAuth = true;
$enableCsrf = true;
$batchLimit = 20;
$usersFile = __DIR__ . '/config/users.json';

// Путь к файлу конфигурации для проверки отключения безопасности
$configFile = __DIR__ . '/config/security.php';
if (file_exists($configFile)) {
    $securityConfig = include $configFile;
    if (isset($securityConfig['requireAuth'])) {
        $requiresAuth = $securityConfig['requireAuth'];
    }
    if (isset($securityConfig['enableCsrf'])) {
        $enableCsrf = $securityConfig['enableCsrf'];
    }
    if (isset($securityConfig['batchLimit'])) {
        $batchLimit = (int) $securityConfig['batchLimit'];
    }
    if (isset($securityConfig['auth']['usersFile'])) {
        $usersFile = $securityConfig['auth']['usersFile'];
    }
}

if ($requiresAuth) {
    try {
        // Инициализация авторизации
        AtomicAuth::init(['usersFile' => $usersFile]);
        
        // Проверка токена
        $headers = AtomicReact::getAllHeaders();
        $token = '';
        foreach ($headers as $name => $value) {
            if (strcasecmp($name, 'Authorization') === 0) {
                $token = $value;
                break;
            }
        }
        
        // Удаляем префикс Bearer, если он есть
        if (strpos($token, 'Bearer ') === 0) {
            $token = substr($token, 7);
        }
        
        if (!AtomicAuth::validateToken($token)) {
            header('HTTP/1.1 401 Unauthorized');
            header('Content-Type: application/json');
            echo json_encode(['error' => 'Unauthorized access']);
            exit;
        }
    } catch (Throwable $e) {
        header('HTTP/1.1 500 Internal Server Error');
        header('Content-Type: application/json');
        echo json_encode(['error' => $e->getMessage()]);
        exit;
    }
}

// Получение и декодирование данных запроса
$inputData = file_get_contents('php://input');
$requestData = json_decode($inputData, true);

if (!$requestData) {
    header('HTTP/1.1 400 Bad Request');
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Invalid JSON data']);
    exit;
}

// Проверяем CSRF-токен, если аутентификация не требуется
if (!$requiresAuth && $enableCsrf) {
    try {
        AtomicReact::verifyCsrfToken($requestData);
    } catch (Exception $e) {
        header('HTTP/1.1 403 Forbidden');
        header('Content-Type: application/json');
        echo json_encode(['error' => $e->getMessage()]);
        exit;
    }
}

// Проверяем, это пакетный запрос или одиночный
$isBatch = isset($requestData['batch']) && is_array($requestData['batch']);

// Устанавливаем лимиты для предотвращения DoS-атак
if ($isBatch && count($requestData['batch']) > $batchLimit) {
    header('HTTP/1.1 400 Bad Request');
    header('Content-Type: application/json');
    echo json_encode(['error' => "Batch request too large. Maximum allowed: {$batchLimit}"]);
    exit;
}

// Обработка запроса
header('Content-Type: application/json');
try {
    if ($isBatch) {
        // Пакетный запрос
        $results = AtomicPHPHandler::executeBatch($requestData['batch'], $batchLimit);
        echo json_encode(['results' => $results]);
    } else {
        // Одиночный запрос, обрабатываем стандартным способом
        $result = AtomicReact::handleAjaxRequest();
        echo json_encode($result);
    }
} catch (Throwable $e) {
    // Логирование ошибки серверной стороны
    error_log("AtomicReact Error: " . $e->getMessage());
    
    // Отправка клиенту информации об ошибке (без раскрытия деталей)
    echo json_encode([
        'error' => 'Request processing error',
        'code' => $e->getCode() ?: 500
    ]);
}
