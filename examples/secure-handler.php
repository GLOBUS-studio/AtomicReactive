<?php
// Подключаем необходимые файлы
require_once '../AtomicReact.php';
require_once '../auth.php';

// Запускаем сессию
session_start();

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

// Проверка CSRF-токена
try {
    AtomicReact::verifyCsrfToken($requestData);
} catch (Exception $e) {
    header('HTTP/1.1 403 Forbidden');
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Invalid CSRF token']);
    exit;
}

// Получаем действие из запроса
$action = $requestData['action'] ?? '';

// Обработка запроса
header('Content-Type: application/json');

try {
    switch ($action) {
        case 'login':
            // Получаем параметры входа
            $username = $requestData['username'] ?? '';
            $password = $requestData['password'] ?? '';
            
            // Простая проверка (для примера)
            if ($username === 'admin' && $password === 'password') {
                // Создаем запись о пользователе в сессии
                $_SESSION['user'] = [
                    'logged_in' => true,
                    'username' => $username,
                    'role' => 'admin',
                    'login_time' => time()
                ];
                
                // Генерируем новый CSRF-токен после входа
                AtomicReact::generateCsrfToken();
                
                echo json_encode([
                    'success' => true,
                    'message' => 'Login successful'
                ]);
            } else {
                // Задержка для защиты от атак перебором
                sleep(1);
                
                // Записываем неудачную попытку входа
                $_SESSION['login_attempts'] = ($_SESSION['login_attempts'] ?? 0) + 1;
                
                echo json_encode([
                    'success' => false,
                    'error' => 'Invalid username or password'
                ]);
            }
            break;
            
        case 'logout':
            // Проверяем, вошел ли пользователь
            if (isset($_SESSION['user'])) {
                // Удаляем данные пользователя
                unset($_SESSION['user']);
                
                // Генерируем новый CSRF-токен после выхода
                AtomicReact::generateCsrfToken();
                
                echo json_encode([
                    'success' => true,
                    'message' => 'Logout successful'
                ]);
            } else {
                echo json_encode([
                    'success' => false,
                    'error' => 'User not logged in'
                ]);
            }
            break;
            
        default:
            echo json_encode([
                'error' => 'Unknown action',
                'action' => $action
            ]);
    }
} catch (Exception $e) {
    // Логируем ошибку
    error_log('Error in secure-handler.php: ' . $e->getMessage());
    
    // Отправляем клиенту обобщенную ошибку (без раскрытия деталей)
    echo json_encode([
        'error' => 'An error occurred processing your request',
        'code' => 500
    ]);
}
