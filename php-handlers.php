<?php
/**
 * Расширенная поддержка PHP обработчиков для JavaScript-событий
 * и пакетных запросов с улучшенной совместимостью с PHP 8.0+.
 */

class AtomicPHPHandler {
    /**
     * Выполнение PHP обработчика для события JavaScript с защитой от ошибок
     * 
     * @param string $componentId ID компонента
     * @param string $method Имя метода
     * @param array $params Параметры вызова
     * @param object $context Контекст выполнения
     * @return mixed Результат выполнения обработчика
     */
    public static function executeMethod($componentId, $method, $params = [], $context = null) {
        // Получаем компонент
        $component = AtomicReact::getComponent($componentId);
        if (!$component) {
            throw new Exception("Component not found: {$componentId}");
        }
        
        // Ищем PHP-обработчик метода
        $methodName = "handle" . ucfirst($method);
        
        // Проверка с использованием method_exists и is_callable для PHP 8 совместимости
        if (method_exists($component, $methodName) && is_callable([$component, $methodName])) {
            try {
                // Вызываем метод с параметрами
                return call_user_func_array([$component, $methodName], [$params, $context]);
            } catch (Throwable $e) {
                // В PHP 7+ и PHP 8+ Throwable перехватит и Error, и Exception
                error_log("Error executing method {$methodName}: " . $e->getMessage());
                throw new Exception("Error executing handler: " . $e->getMessage(), 0, $e);
            }
        } else {
            // Проверяем, есть ли обработчик незарегистрированных методов
            if (method_exists($component, 'handleMissingMethod') && 
                is_callable([$component, 'handleMissingMethod'])) {
                return call_user_func_array(
                    [$component, 'handleMissingMethod'], 
                    [$method, $params, $context]
                );
            }
            
            throw new Exception("PHP handler not found: {$methodName} in component {$componentId}");
        }
    }
    
    /**
     * Обработка пакетного запроса с улучшенной обработкой ошибок и ограничением ресурсов
     * 
     * @param array $batch Массив запросов для выполнения
     * @param int $batchLimit Максимальное количество запросов в пакете
     * @return array Массив результатов выполнения запросов
     */
    public static function executeBatch($batch, $batchLimit = 20) {
        // Проверка формата входных данных
        if (!is_array($batch)) {
            throw new Exception('Invalid batch format: must be an array');
        }
        
        // Ограничение на количество запросов в пакете
        if (count($batch) > $batchLimit) {
            throw new Exception("Batch size exceeds limit: {$batchLimit}");
        }
        
        $results = [];
        $startTime = microtime(true);
        $timeLimit = 30; // Секунд на все операции пакета
        
        foreach ($batch as $index => $request) {
            try {
                // Проверка времени выполнения запроса
                if (microtime(true) - $startTime > $timeLimit) {
                    $results[$index] = [
                        'error' => 'Batch execution time limit exceeded',
                        'status' => 429 // Too Many Requests
                    ];
                    continue;
                }
                
                // Проверка корректности запроса
                if (!isset($request['id']) || !isset($request['action'])) {
                    $results[$index] = [
                        'error' => 'Invalid request format',
                        'status' => 400
                    ];
                    continue;
                }
                
                $componentId = $request['id'];
                $action = $request['action'];
                $params = $request['params'] ?? [];
                
                // Проверка наличия компонента
                $component = AtomicReact::getComponent($componentId);
                if (!$component) {
                    $results[$index] = [
                        'error' => "Component not found: {$componentId}",
                        'status' => 404
                    ];
                    continue;
                }
                
                // Выполнение запрошенного действия
                switch ($action) {
                    case 'getState':
                        $results[$index] = ['state' => $component->getState()];
                        break;
                        
                    case 'setState':
                        $component->setState($params);
                        $results[$index] = [
                            'state' => $component->getState(),
                            'html' => $component->render()
                        ];
                        break;
                        
                    case 'executeMethod':
                        $methodName = $params['method'] ?? '';
                        $methodParams = $params['params'] ?? [];
                        
                        if (empty($methodName)) {
                            $results[$index] = [
                                'error' => 'Method name not specified',
                                'status' => 400
                            ];
                            continue 2;
                        }
                        
                        try {
                            $result = self::executeMethod(
                                $componentId, 
                                $methodName, 
                                $methodParams
                            );
                            
                            $results[$index] = [
                                'state' => $component->getState(),
                                'html' => $component->render(),
                                'result' => $result
                            ];
                        } catch (Exception $e) {
                            $results[$index] = [
                                'error' => $e->getMessage(),
                                'status' => 500
                            ];
                        }
                        break;
                        
                    default:
                        $results[$index] = [
                            'error' => "Unknown action: {$action}",
                            'status' => 400
                        ];
                }
            } catch (Throwable $e) {
                $results[$index] = [
                    'error' => $e->getMessage(),
                    'status' => 500
                ];
                
                error_log("Batch request #{$index} error: " . $e->getMessage());
            }
        }
        
        return $results;
    }
    
    /**
     * Регистрирует PHP-обработчики для всех методов, указанных в getJSMethods()
     * Совместимо с PHP 7.x и PHP 8.x
     * 
     * @param AtomicComponent $component Экземпляр компонента
     */
    public static function registerPhpHandlers($component) {
        $jsMethods = $component->getJSMethods();
        
        foreach ($jsMethods as $methodName => $jsCode) {
            // Создаем PHP-обработчики для методов по шаблону
            $phpMethodName = "handle" . ucfirst($methodName);
            
            // Если метод еще не определен в компоненте, создаем заглушку
            if (!method_exists($component, $phpMethodName)) {
                try {
                    // Проверка поддержки свойств-функций (для PHP 8.0+)
                    $reflection = new ReflectionClass($component);
                    if (PHP_VERSION_ID >= 80000) {
                        // С PHP 8 можно использовать анонимные функции в динамических свойствах
                        $component->$phpMethodName = function($params = [], $context = null) use ($methodName) {
                            // По умолчанию просто возвращаем параметры
                            return [
                                'status' => 'success',
                                'message' => "PHP handler for {$methodName} executed",
                                'params' => $params
                            ];
                        };
                    } else {
                        // PHP 7.x не поддерживает динамическое добавление методов
                        // Вместо этого используем "магический" метод __call для перехвата вызовов
                        // Метод __call должен быть реализован в базовом классе компонента
                        if (!method_exists($component, '__call')) {
                            throw new Exception(
                                "Dynamic method addition not supported in PHP {PHP_VERSION}. " .
                                "Implement __call in the component class."
                            );
                        }
                        
                        // Сохраняем информацию о методе в массиве
                        $component->_dynamicHandlers[$phpMethodName] = $methodName;
                    }
                } catch (Exception $e) {
                    error_log("Failed to register PHP handler for {$methodName}: " . $e->getMessage());
                }
            }
        }
        
        return $component;
    }
}

/**
 * Расширение базового класса компонента для поддержки PHP обработчиков
 * с улучшенной поддержкой PHP 8.x
 */
class AtomicComponentWithHandlers extends AtomicComponent {
    // Массив для хранения динамических обработчиков для PHP 7.x
    protected $_dynamicHandlers = [];
    
    public function __construct($props = [], $initialState = []) {
        parent::__construct($props, $initialState);
        
        // Регистрируем обработчики PHP для JS-методов
        $this->registerPhpHandlers();
    }
    
    /**
     * Магический метод для перехвата вызовов динамически добавленных методов
     * (используется для PHP 7.x, в PHP 8.0+ возможно прямое добавление методов)
     */
    public function __call($method, $arguments) {
        // Проверяем, есть ли метод в списке динамических обработчиков
        if (isset($this->_dynamicHandlers[$method])) {
            $methodName = $this->_dynamicHandlers[$method];
            // По умолчанию просто возвращаем параметры
            return [
                'status' => 'success',
                'message' => "PHP handler for {$methodName} executed",
                'params' => $arguments[0] ?? []
            ];
        }
        
        // Обработчик для неизвестных методов
        if ($method === 'handleMissingMethod' || method_exists($this, 'handleMissingMethod')) {
            // Используем проверку наличия метода для поддержки PHP 7.x
            if (method_exists($this, 'handleMissingMethod')) {
                return call_user_func_array([$this, 'handleMissingMethod'], $arguments);
            }
        }
        
        throw new Exception("Method {$method} not found");
    }
    
    /**
     * Регистрация PHP-обработчиков для методов
     */
    protected function registerPhpHandlers() {
        AtomicPHPHandler::registerPhpHandlers($this);
        return $this;
    }
    
    /**
     * Переопределение метода для генерации JS, чтобы добавить поддержку
     * вызова PHP-обработчиков
     */
    protected function generateJS() {
        $jsMethods = $this->getJSMethods();
        $jsMethodsCode = '';
        
        foreach ($jsMethods as $method => $code) {
            // Проверяем, хотим ли мы обрабатывать метод на сервере
            $phpHandler = "handle" . ucfirst($method);
            if (method_exists($this, $phpHandler)) {
                // Создаем обертку для вызова серверного метода
                $jsMethodsCode .= "'{$method}': function(params, event) {
                    // Вызываем PHP-обработчик через AJAX
                    AtomicReact.sendToServer('{$this->id}', 'executeMethod', {
                        method: '{$method}',
                        params: params || {}
                    })
                    .then(function(response) {
                        // Обработчик успешного ответа
                        if (response && response.state) {
                            // Обновляем состояние компонента
                            this.setState(response.state);
                        }
                    }.bind(this))
                    .catch(function(error) {
                        console.error('Error calling PHP handler:', error);
                    });
                    
                    // Также выполняем JavaScript-код
                    {$code}.call(this, params, event);
                },";
            } else {
                // Если PHP-обработчика нет, оставляем только JS-код
                $jsMethodsCode .= "'{$method}': {$code},";
            }
        }
        
        // Сериализуем состояние для гидратации
        $serializedState = json_encode($this->state);
        
        return "<script>
            document.addEventListener('DOMContentLoaded', function() {
                AtomicReact.createComponent(
                    '{$this->id}', 
                    document.getElementById('{$this->id}').innerHTML,
                    {$serializedState}, 
                    { {$jsMethodsCode} }
                );
            });
        </script>";
    }
}
