<?php
require_once 'AtomicReact.php';

// Проверка метода запроса
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('HTTP/1.1 405 Method Not Allowed');
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Method not allowed']);
    exit;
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

// Обработка запроса
header('Content-Type: application/json');
try {
    $result = AtomicReact::handleAjaxRequest();
    echo json_encode($result);
} catch (Exception $e) {
    // Логирование ошибки серверной стороны
    error_log("AtomicReact Error: " . $e->getMessage());
    
    // Отправка клиенту информации об ошибке
    echo json_encode([
        'error' => 'Internal server error', 
        'message' => $e->getMessage()
    ]);
}
