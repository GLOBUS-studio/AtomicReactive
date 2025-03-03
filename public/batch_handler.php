<?php
/**
 * Публичный обработчик пакетных запросов для AtomicReact
 * 
 * Этот файл является точкой входа для пакетных AJAX-запросов от компонентов AtomicReact.
 * Он направляет запросы на обработчик пакетных запросов фреймворка.
 */

// Устанавливаем путь к корню проекта
define('ATOMIC_ROOT', dirname(__DIR__));

// Подключаем основные компоненты фреймворка
require_once ATOMIC_ROOT . '/src/server/AtomicReact.php';
require_once ATOMIC_ROOT . '/src/server/php-handlers.php';
require_once ATOMIC_ROOT . '/src/server/auth.php';

// Обрабатываем запрос
try {
    // Подключаем обработчик пакетных запросов
    require_once ATOMIC_ROOT . '/src/server/handlers/batch_handler.php';
    
} catch (Exception $e) {
    // Логирование ошибки
    $logDir = ATOMIC_ROOT . '/logs';
    if (file_exists($logDir) && is_dir($logDir) && is_writable($logDir)) {
        error_log(date('Y-m-d H:i:s') . ' - Batch Error: ' . $e->getMessage() . "\n", 3, $logDir . '/error.log');
    }
    
    // Отправляем клиенту информацию об ошибке
    header('HTTP/1.1 500 Internal Server Error');
    header('Content-Type: application/json');
    echo json_encode([
        'error' => 'Internal server error',
        'code' => $e->getCode() ?: 500
    ]);
}
