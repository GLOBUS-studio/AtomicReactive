<?php
require_once '../AtomicReact.php';
require_once '../php-handlers.php';
require_once '../auth.php';

// Проверяем, авторизован ли пользователь
session_start();
$isLoggedIn = isset($_SESSION['user']) && $_SESSION['user']['logged_in'] === true;

// Генерируем CSRF-токен для защиты от CSRF-атак
$csrfToken = AtomicReact::generateCsrfToken();

// Создаем компонент с обработчиками на PHP и улучшенной безопасностью
require_once __DIR__ . '/components.php';

// Добавляем стили для компонента
echo "
<style>
body {
    font-family: Arial, sans-serif;
    line-height: 1.6;
    margin: 0;
    padding: 20px;
    background-color: #f5f5f5;
}

.login-form, .secure-component {
    max-width: 600px;
    margin: 0 auto;
    background: #fff;
    padding: 20px;
    border-radius: 5px;
    box-shadow: 0 0 10px rgba(0,0,0,0.1);
}

h2 {
    color: #333;
    margin-top: 0;
}

.form-group {
    margin-bottom: 15px;
}

label {
    display: block;
    margin-bottom: 5px;
    font-weight: bold;
}

input[type='text'], input[type='password'] {
    width: 100%;
    padding: 8px;
    border: 1px solid #ddd;
    border-radius: 4px;
    box-sizing: border-box;
}

button {
    background-color: #4CAF50;
    color: white;
    border: none;
    padding: 10px 15px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 16px;
}

button:hover {
    background-color: #45a049;
}

.error-message {
    color: red;
    margin: 10px 0;
}

.welcome {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
}

.secure-data, .message-form {
    margin-top: 20px;
    padding: 15px;
    background-color: #f9f9f9;
    border-radius: 4px;
}

.data-container {
    border: 1px solid #ddd;
    padding: 10px;
    margin: 10px 0;
    background-color: white;
}

.messages {
    margin-top: 10px;
    max-height: 200px;
    overflow-y: auto;
    border: 1px solid #ddd;
    padding: 10px;
    margin-bottom: 10px;
    background-color: white;
}

.message {
    padding: 5px 0;
    border-bottom: 1px solid #eee;
}

.message:last-child {
    border-bottom: none;
}

#message-input {
    width: 78%;
    margin-right: 2%;
}

.message-form button {
    width: 20%;
}
</style>
";

// Включаем необходимые модули фреймворка
echo AtomicReact::renderModules(['store', 'hydration']);

// Регистрируем компонент
$secureComponent = AtomicReact::registerComponent(
    new SecureComponent([], [
        'secureData' => 'Нажмите "Обновить данные" для загрузки защищенных данных.',
        'messages' => []
    ])
);

// Выводим заголовок страницы
echo "<h1>Демонстрация безопасности AtomicReact</h1>";

// Добавляем информацию для отладки CSRF-токена
echo "<!-- CSRF Token: {$csrfToken} -->";

// Выводим компонент
echo $secureComponent->toHTML();

// Добавляем описание примера
echo "
<div style='max-width: 600px; margin: 20px auto; padding: 15px; background: #fff; border-radius: 5px; box-shadow: 0 0 10px rgba(0,0,0,0.1);'>
    <h3>О примере</h3>
    <p>Этот пример демонстрирует улучшенные функции безопасности в AtomicReact:</p>
    <ul>
        <li>Защита от CSRF-атак</li>
        <li>Обработка ошибок на стороне клиента и сервера</li>
        <li>Пакетные запросы для оптимизации</li>
        <li>Проверка авторизации для доступа к данным</li>
        <li>Безопасная передача данных между клиентом и сервером</li>
    </ul>
    <p><em>Для тестирования: логин - <strong>admin</strong>, пароль - <strong>password</strong></em></p>
</div>
";