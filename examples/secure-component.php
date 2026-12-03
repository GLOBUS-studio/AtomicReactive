<?php
require_once __DIR__ . '/../AtomicReact.php';
require_once __DIR__ . '/../php-handlers.php';

class SecureComponent extends AtomicComponentWithHandlers {
    public function render() {
        global $isLoggedIn, $csrfToken;
        
        // Разный контент для авторизованных и неавторизованных пользователей
        if (!$isLoggedIn) {
            return "
                <div class='login-form'>
                    <h2>Войдите в систему</h2>
                    <form id='login-form' method='post'>
                        <div class='form-group'>
                            <label for='username'>Имя пользователя:</label>
                            <input type='text' id='username' name='username' required>
                        </div>
                        <div class='form-group'>
                            <label for='password'>Пароль:</label>
                            <input type='password' id='password' name='password' required>
                        </div>
                        <input type='hidden' name='csrf_token' value='{$csrfToken}'>
                        <div class='error-message' style='display:none;color:red;' id='login-error'></div>
                        <button type='button' data-atomic-event data-event-type='click' data-event-handler='login'>Войти</button>
                    </form>
                </div>
            ";
        }
        
        // Содержимое для авторизованных пользователей
        $user = $_SESSION['user']['username'] ?? 'Пользователь';
        $secureData = $this->state['secureData'] ?? 'Загрузка защищенных данных...';
        $messages = $this->state['messages'] ?? [];
        
        $messagesHtml = "";
        foreach ($messages as $message) {
            $messagesHtml .= "<div class='message'>{$message}</div>";
        }
        
        return "
            <div class='secure-component'>
                <div class='welcome'>
                    <h2>Добро пожаловать, {$user}!</h2>
                    <button data-atomic-event data-event-type='click' data-event-handler='logout'>Выйти</button>
                </div>
                
                <div class='secure-data'>
                    <h3>Защищенные данные</h3>
                    <div class='data-container'>{$secureData}</div>
                    <button data-atomic-event data-event-type='click' data-event-handler='loadSecureData'>Обновить данные</button>
                </div>
                
                <div class='message-form'>
                    <h3>Сообщения</h3>
                    <div class='messages'>{$messagesHtml}</div>
                    <div class='form-group'>
                        <input type='text' id='message-input' placeholder='Ваше сообщение'>
                        <button data-atomic-event data-event-type='click' data-event-handler='addMessage'>Отправить</button>
                    </div>
                    <input type='hidden' id='csrf-token' value='{$csrfToken}'>
                </div>
            </div>
        ";
    }
    
    // JavaScript методы
    public function getJSMethods() {
        global $csrfToken;
        
        return [
            'login' => "function() {
                const username = document.getElementById('username').value;
                const password = document.getElementById('password').value;
                const csrfToken = document.querySelector('input[name=\"csrf_token\"]').value;
                
                if (!username || !password) {
                    document.getElementById('login-error').textContent = 'Введите имя пользователя и пароль';
                    document.getElementById('login-error').style.display = 'block';
                    return;
                }
                
                // AJAX запрос с CSRF-токеном
                fetch('secure-handler.php', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-Token': csrfToken
                    },
                    body: JSON.stringify({
                        action: 'login',
                        username: username,
                        password: password
                    })
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        // Перезагружаем страницу после успешной авторизации
                        window.location.reload();
                    } else {
                        document.getElementById('login-error').textContent = data.error || 'Ошибка входа';
                        document.getElementById('login-error').style.display = 'block';
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    document.getElementById('login-error').textContent = 'Произошла ошибка. Попробуйте позже.';
                    document.getElementById('login-error').style.display = 'block';
                });
            }",
            
            'logout' => "function() {
                const csrfToken = document.getElementById('csrf-token').value;
                
                fetch('secure-handler.php', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-Token': csrfToken
                    },
                    body: JSON.stringify({
                        action: 'logout'
                    })
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        window.location.reload();
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    alert('Ошибка выхода из системы');
                });
            }",
            
            'loadSecureData' => "function() {
                const csrfToken = document.getElementById('csrf-token').value;
                
                // Вызов серверного метода через AJAX с передачей CSRF-токена
                AtomicReact.sendToServer('{$this->id}', 'executeMethod', {
                    method: 'loadSecureData',
                    params: { },
                    csrf_token: csrfToken
                })
                .then(response => {
                    if (response && response.state) {
                        this.setState(response.state);
                    }
                })
                .catch(error => {
                    console.error('Error loading secure data:', error);
                    alert('Ошибка загрузки защищенных данных');
                });
            }",
            
            'addMessage' => "function() {
                const input = document.getElementById('message-input');
                const message = input.value.trim();
                const csrfToken = document.getElementById('csrf-token').value;
                
                if (!message) return;
                
                // Используем пакетный запрос для отправки нескольких команд за один запрос
                const batchData = {
                    batch: [
                        {
                            id: this.id,
                            action: 'executeMethod',
                            params: {
                                method: 'addMessage',
                                params: { message: message }
                            }
                        }
                    ],
                    csrf_token: csrfToken
                };
                
                fetch('batch_handler.php', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-Token': csrfToken
                    },
                    body: JSON.stringify(batchData)
                })
                .then(response => response.json())
                .then(data => {
                    if (data.results && data.results[0] && data.results[0].state) {
                        this.setState(data.results[0].state);
                        input.value = '';
                    }
                })
                .catch(error => {
                    console.error('Error in batch request:', error);
                });
            }"
        ];
    }
    
    // PHP обработчик для метода loadSecureData
    public function handleLoadSecureData($params = [], $context = null) {
        // Проверяем авторизацию пользователя
        if (!isset($_SESSION['user']) || $_SESSION['user']['logged_in'] !== true) {
            throw new Exception('Unauthorized access');
        }
        
        // Имитация загрузки защищенных данных
        $secureData = [
            'Конфиденциальные данные #1: ' . rand(1000, 9999),
            'Конфиденциальные данные #2: ' . date('Y-m-d H:i:s'),
            'Пользователь: ' . $_SESSION['user']['username']
        ];
        
        // Обновляем состояние компонента
        $this->state['secureData'] = implode('<br>', $secureData);
        
        return [
            'status' => 'success',
            'message' => 'Защищенные данные загружены'
        ];
    }
    
    // PHP обработчик для метода addMessage
    public function handleAddMessage($params = [], $context = null) {
        // Проверяем авторизацию пользователя
        if (!isset($_SESSION['user']) || $_SESSION['user']['logged_in'] !== true) {
            throw new Exception('Unauthorized access');
        }
        
        $message = $params['message'] ?? '';
        if (empty($message)) {
            return [
                'status' => 'error',
                'message' => 'Сообщение не может быть пустым'
            ];
        }
        
        // Создаем массив сообщений, если его нет
        if (!isset($this->state['messages'])) {
            $this->state['messages'] = [];
        }
        
        // Добавляем сообщение с именем пользователя
        $username = $_SESSION['user']['username'] ?? 'Гость';
        $this->state['messages'][] = "<strong>{$username}</strong>: " . htmlspecialchars($message);
        
        // Ограничиваем количество сообщений
        if (count($this->state['messages']) > 10) {
            $this->state['messages'] = array_slice($this->state['messages'], -10);
        }
        
        return [
            'status' => 'success',
            'message' => 'Сообщение добавлено'
        ];
    }
}