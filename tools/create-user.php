<?php
// Скрипт для создания пользователей для тестирования
require_once '../auth.php';

// Проверяем, запущен ли скрипт из командной строки
if (php_sapi_name() !== 'cli') {
    echo "Этот скрипт должен запускаться из командной строки\n";
    exit(1);
}

// Парсим аргументы командной строки
$options = getopt('', ['username:', 'password:', 'role::', 'file::']);

// Проверяем обязательные параметры
if (!isset($options['username']) || !isset($options['password'])) {
    echo "Использование: php create-user.php --username=имя --password=пароль [--role=роль] [--file=путь_к_файлу]\n";
    exit(1);
}

$username = $options['username'];
$password = $options['password'];
$role = $options['role'] ?? 'user';
$file = $options['file'] ?? '../config/users.json';

// Проверяем, что директория существует
$dir = dirname($file);
if (!is_dir($dir)) {
    if (!mkdir($dir, 0755, true)) {
        echo "Не удалось создать директорию {$dir}\n";
        exit(1);
    }
}

// Загружаем существующих пользователей или создаем пустой массив
$users = [];
if (file_exists($file)) {
    $users = json_decode(file_get_contents($file), true) ?? [];
}

// Хешируем пароль
$hashedPassword = AtomicAuth::hashPassword($password);

// Добавляем или обновляем пользователя
$users[$username] = [
    'password' => $hashedPassword,
    'roles' => [$role],
    'tokenTTL' => 3600, // Токен действителен 1 час
    'created' => time()
];

// Сохраняем пользователей в файл
if (file_put_contents($file, json_encode($users, JSON_PRETTY_PRINT))) {
    echo "Пользователь {$username} с ролью {$role} успешно " . 
         (isset($users[$username]) ? "обновлен" : "создан") . ".\n";
} else {
    echo "Ошибка при сохранении пользователя.\n";
    exit(1);
}

echo "Файл пользователей: {$file}\n";
