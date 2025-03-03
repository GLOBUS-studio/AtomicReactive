<?php
require_once '../AtomicReact.php';
require_once '../php-handlers.php';

// Создаем компонент с обработчиками на PHP
class ServerSideComponent extends AtomicComponentWithHandlers {
    public function render() {
        $counter = $this->state['counter'] ?? 0;
        $serverTime = $this->state['serverTime'] ?? date('H:i:s');
        $messages = $this->state['messages'] ?? [];
        
        $messagesHtml = "";
        foreach ($messages as $message) {
            $messagesHtml .= "<div class='message'>{$message}</div>";
        }
        
        return "
            <div class='server-component'>
                <h1>Компонент с PHP обработчиками</h1>
                <div class='counter'>
                    Счетчик: {$counter}
                    <button data-atomic-event data-event-type='click' data-event-handler='increment'>+</button>
                    <button data-atomic-event data-event-type='click' data-event-handler='decrement'>-</button>
                </div>
                <div class='server-time'>
                    Время на сервере: {$serverTime}
                    <button data-atomic-event data-event-handler='updateServerTime'>Обновить</button>
                </div>
                <div class='message-form'>
                    <input type='text' id='message-input' placeholder='Сообщение'>
                    <button data-atomic-event data-event-handler='addMessage'>Добавить</button>
                </div>
                <div class='messages'>
                    {$messagesHtml}
                </div>
            </div>
        ";
    }
    
    // JavaScript методы
    public function getJSMethods() {
        return [
            'increment' => "function() { 
                this.state.counter++; 
            }",
            'decrement' => "function() { 
                if (this.state.counter > 0) this.state.counter--; 
            }",
            'updateServerTime' => "function() { 
                // Этот метод полностью обрабатывается на сервере 
            }",
            'addMessage' => "function() { 
                const input = document.getElementById('message-input');
                if (input && input.value) {
                    // Отправляем сообщение на сервер, но также обновляем UI сразу
                    if (!this.state.messages) this.state.messages = [];
                    this.state.messages.push('Клиент: ' + input.value);
                    input.value = '';
                }
            }"
        ];
    }
    
    // PHP обработчик для метода updateServerTime
    public function handleUpdateServerTime($params = [], $context = null) {
        // Обновляем время на сервере
        $this->state['serverTime'] = date('H:i:s');
        
        return [
            'status' => 'success',
            'message' => 'Server time updated'
        ];
    }
    
    // PHP обработчик для метода addMessage
    public function handleAddMessage($params = [], $context = null) {
        // Получаем сообщение из параметров
        $message = isset($params['message']) ? $params['message'] : null;
        
        if (!$message && isset($_POST['message'])) {
            $message = $_POST['message'];
        }
        
        // Добавляем сообщение от сервера
        if (!isset($this->state['messages'])) {
            $this->state['messages'] = [];
        }
        
        // Добавляем сообщение с пометкой от сервера
        $this->state['messages'][] = "Сервер: " . ($message ?: "Получено в " . date('H:i:s'));
        
        return [
            'status' => 'success',
            'message' => 'Message added on server'
        ];
    }
}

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
