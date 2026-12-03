<?php
// Скрипт для создания пользователей.
require_once __DIR__ . '/../auth.php';

if (php_sapi_name() !== 'cli') {
    echo "Этот скрипт должен запускаться из командной строки\n";
    exit(1);
}

$options = getopt('', ['username:', 'password:', 'role::', 'file::']);

if (!isset($options['username']) || !isset($options['password'])) {
    echo "Использование: php create-user.php --username=имя --password=пароль [--role=роль] [--file=путь_к_файлу]\n";
    exit(1);
}

$username = $options['username'];
$password = $options['password'];
$role = $options['role'] ?? 'user';
$file = $options['file'] ?? __DIR__ . '/../config/users.json';

$dir = dirname($file);
if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
    echo "Не удалось создать директорию {$dir}\n";
    exit(1);
}

$users = [];
if (file_exists($file)) {
    $users = json_decode(file_get_contents($file), true) ?? [];
}

$existed = isset($users[$username]);
$users[$username] = [
    'password' => AtomicAuth::hashPassword($password),
    'roles' => [$role],
    'tokenTTL' => 3600,
    'created' => time()
];

if (file_put_contents($file, json_encode($users, JSON_PRETTY_PRINT)) === false) {
    echo "Ошибка при сохранении пользователя.\n";
    exit(1);
}

echo "Пользователь {$username} с ролью {$role} успешно " .
     ($existed ? "обновлен" : "создан") . ".\n";
echo "Файл пользователей: {$file}\n";
