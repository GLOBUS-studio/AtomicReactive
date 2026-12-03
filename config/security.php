<?php
/**
 * Конфигурация безопасности для AtomicReact
 * 
 * Этот файл содержит настройки безопасности для управления доступом к API
 * и защиты от различных типов атак.
 */

return [
    // Требуется ли авторизация для доступа к API
    // true - для защищенных API, false - для публичных (не рекомендуется для продакшн)
    'requireAuth' => true,
    
    // Максимальное количество запросов в пакетном запросе
    'batchLimit' => 20,
    
    // Включить защиту от CSRF-атак
    'enableCsrf' => true,
    
    // Имя заголовка для CSRF-токена
    'csrfHeaderName' => 'X-CSRF-Token',
    
    // Имя параметра для CSRF-токена
    'csrfParamName' => 'csrf_token',
    
    // Настройки для защиты от брутфорс атак
    'bruteForceProtection' => [
        'enabled' => true,
        'maxAttempts' => 5,        // Максимальное количество неудачных попыток
        'lockoutTime' => 900,      // Время блокировки в секундах (15 минут)
        'resetTime' => 3600        // Время сброса счетчика попыток (60 минут)
    ],
    
    // Настройки авторизации
    'auth' => [
        'usersFile' => __DIR__ . '/users.json',  // Путь к файлу с пользователями
        'tokenTTL' => 3600,                       // Время жизни токена в секундах
        'tokenRenewal' => true,                   // Автоматическое продление токена
        'sessionName' => 'atomic_session',        // Имя сессии
        'cookieSecure' => true,                   // Использовать Secure cookie (только HTTPS)
        'cookieHttpOnly' => true,                 // Использовать HttpOnly cookie
        'cookieSameSite' => 'Strict',             // Политика SameSite для cookie
        'allowedOrigins' => [                     // Разрешенные источники для CORS
            'http://localhost',
            'https://example.com'
        ]
    ],
    
    // Настройки для конфигурации HTTP-заголовков безопасности
    'securityHeaders' => [
        'X-Content-Type-Options' => 'nosniff',
        'X-Frame-Options' => 'SAMEORIGIN',
        'X-XSS-Protection' => '1; mode=block',
        'Referrer-Policy' => 'strict-origin-when-cross-origin',
        // Runtime-компиляция шаблонов использует new Function().
        // Без 'unsafe-eval' шаблоны не выполнятся; для строгого CSP нужен
        // предварительно собранный render-функционал.
        'Content-Security-Policy' => "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    ],
    
    // Логирование событий безопасности
    'securityLogging' => [
        'enabled' => true,
        'logFile' => __DIR__ . '/../logs/security.log',
        'logLevel' => 'warning',    // debug, info, warning, error
        'logIp' => true,           // Логировать IP-адреса
        'logUserAgent' => true     // Логировать User-Agent
    ]
];
