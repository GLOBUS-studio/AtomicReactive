<?php
/**
 * Настройки, которые реально используются batch_handler.php.
 */
return [
    // Требовать Bearer-токен для batch_handler.php.
    'requireAuth' => true,

    // Максимальное количество запросов в пакете.
    'batchLimit' => 20,

    // CSRF-проверка для публичного режима (requireAuth = false).
    'enableCsrf' => true,

    // Файл пользователей для AtomicAuth.
    'auth' => [
        'usersFile' => __DIR__ . '/users.json'
    ]
];
