<?php
require_once __DIR__ . '/../AtomicReact.php';
require_once __DIR__ . '/../php-handlers.php';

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