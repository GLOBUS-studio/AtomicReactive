<?php
require_once '../AtomicReact.php';
require_once '../php-handlers.php';

// Создаем компонент с обработчиками на PHP
require_once __DIR__ . '/components.php';

// Добавляем стили
echo "
<style>
.server-component {
    max-width: 600px;
    margin: 20px auto;
    padding: 20px;
    border: 1px solid #ccc;
    border-radius: 5px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    font-family: Arial, sans-serif;
}

.counter, .server-time {
    margin: 15px 0;
    padding: 10px;
    background-color: #f5f5f5;
    border-radius: 3px;
}

.message-form {
    margin: 20px 0;
}

.message-form input {
    padding: 8px;
    width: 70%;
    border: 1px solid #ddd;
    border-radius: 3px;
}

.message-form button, .counter button, .server-time button {
    padding: 8px 15px;
    margin-left: 10px;
    background-color: #4CAF50;
    color: white;
    border: none;
    border-radius: 3px;
    cursor: pointer;
}

.messages {
    margin-top: 15px;
}

.message {
    padding: 10px;
    margin: 5px 0;
    background-color: #e9f5f8;
    border-left: 3px solid #2196F3;
    border-radius: 3px;
}
</style>
";

// Подключаем клиентские скрипты
echo AtomicReact::renderClientLib();

// Создаем и регистрируем компонент
$serverComponent = AtomicReact::registerComponent(
    new ServerSideComponent([], [
        'counter' => 0,
        'serverTime' => date('H:i:s'),
        'messages' => ['Система: Компонент инициализирован']
    ])
);

// Выводим компонент
echo "<h1>Демонстрация PHP обработчиков</h1>";
echo $serverComponent->toHTML();