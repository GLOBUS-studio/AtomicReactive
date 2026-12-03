<?php

// Подключаем конфигурацию
require_once __DIR__ . '/config.php';

class AtomicComponent {
    protected $id;
    protected $state;
    protected $props;
    protected $template;
    protected static $csrfMetaRendered = false;

    public function __construct($props = [], $initialState = []) {
        $this->id = uniqid('atomic_');
        $this->props = $props;
        $this->state = $initialState;
    }

    public function render() {
        // Должен быть переопределен в дочернем классе
        return "";
    }

    public function setState($newState) {
        $this->state = array_merge($this->state, $newState);
        return $this;
    }

    public function getState() {
        return $this->state;
    }

    public function getId() {
        return $this->id;
    }

    public function getProps() {
        return $this->props;
    }

    public function setTemplate($template) {
        $this->template = $template;
        return $this;
    }

    public function getTemplate() {
        return $this->template;
    }

    public function getJSMethods() {
        // Возвращает методы, которые будут доступны в JavaScript
        return [];
    }

    public function toHTML() {
        $html = $this->render();
        $id = htmlspecialchars($this->id, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $csrfMeta = '';
        if (!self::$csrfMetaRendered) {
            $token = htmlspecialchars(AtomicReact::generateCsrfToken(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            $csrfMeta = "<meta name='csrf-token' content='{$token}'>";
            self::$csrfMetaRendered = true;
        }
        $wrappedHtml = "{$csrfMeta}<div id='{$id}' data-atomic-component>{$html}</div>";
        $script = $this->generateJS();
        return $wrappedHtml . $script;
    }

    protected function generateJS() {
        $jsMethods = $this->getJSMethods();
        $jsMethodsCode = '';

        foreach ($jsMethods as $method => $code) {
            $jsMethodsCode .= json_encode((string) $method) . ": {$code},";
        }

        // Сериализуем состояние для гидратации.
        // JSON_HEX_TAG не дает </script> закрыть inline-скрипт.
        $serializedState = json_encode(
            $this->state,
            JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
        );
        $id = json_encode($this->id);

        return "<script>
            document.addEventListener('DOMContentLoaded', function() {
                AtomicReact.createComponent(
                    {$id},
                    document.getElementById({$id}).innerHTML,
                    {$serializedState},
                    { {$jsMethodsCode} }
                );
            });
        </script>";
    }
}

class AtomicReact {
    private static $components = [];
    private static $basePath = '';
    private static $baseUrl = '';
    private static $config = null;

    // Инициализация с учетом конфигурации
    public static function init($config = null) {
        if ($config) {
            self::$config = $config;
            if (isset($config['basePath'])) {
                self::setBasePath($config['basePath']);
            }
            if (isset($config['baseUrl'])) {
                self::setBaseUrl($config['baseUrl']);
            }
        } else {
            self::$config = AtomicReactConfig::getConfig();
            self::setBasePath(self::$config['basePath']);
            self::setBaseUrl(self::$config['baseUrl']);
        }

        self::loadComponentDefinitions();
        return self::$config;
    }

    private static function ensureSession() {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }
    }

    private static function loadComponentDefinitions() {
        $bootstrap = self::getBasePath() . DIRECTORY_SEPARATOR . 'components.php';
        if (is_file($bootstrap)) {
            require_once $bootstrap;
        }
    }

    // Устанавливаем базовый путь к JS файлам (файловая система)
    public static function setBasePath($path) {
        self::$basePath = rtrim($path, '/\\');
    }

    // Получаем базовый путь
    public static function getBasePath() {
        return self::$basePath ?: '.';
    }

    // Устанавливаем базовый URL для JS файлов (в браузере)
    public static function setBaseUrl($url) {
        self::$baseUrl = rtrim($url, '/');
    }

    // Получаем базовый URL
    public static function getBaseUrl() {
        // Если URL не задан, используем путь к файлам
        if (!self::$baseUrl) {
            $scriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
            return $scriptDir === '/' ? '' : $scriptDir;
        }

        return self::$baseUrl;
    }

    public static function registerComponent($component) {
        self::$components[$component->getId()] = $component;
        self::ensureSession();
        $_SESSION['atomic_components'][$component->getId()] = [
            'class' => get_class($component),
            'props' => $component->getProps(),
            'state' => $component->getState()
        ];
        return $component;
    }

    public static function getComponent($id) {
        if (isset(self::$components[$id])) {
            return self::$components[$id];
        }

        self::ensureSession();
        $descriptor = $_SESSION['atomic_components'][$id] ?? null;
        if (!$descriptor) {
            return null;
        }

        $class = $descriptor['class'] ?? '';
        if (!is_string($class) || !class_exists($class)) {
            throw new Exception("Component class is not available: {$class}");
        }

        $component = new $class($descriptor['props'] ?? [], $descriptor['state'] ?? []);
        if (!$component instanceof AtomicComponent) {
            throw new Exception("Invalid component class: {$class}");
        }

        self::$components[$id] = $component;
        return $component;
    }

    public static function syncComponent($component) {
        $id = $component->getId();
        $_SESSION['atomic_components'][$id] = [
            'class' => get_class($component),
            'props' => $component->getProps(),
            'state' => $component->getState()
        ];
    }

    public static function handleAjaxRequest($data = null) {
        if ($data === null) {
            $data = json_decode(file_get_contents('php://input'), true);
        }

        if (!$data) {
            throw new Exception('Invalid JSON data');
        }

        // Проверка CSRF-токена для повышения безопасности
        self::verifyCsrfToken($data);

        $id = $data['id'] ?? '';
        $action = $data['action'] ?? '';
        $params = $data['params'] ?? [];

        $component = self::getComponent($id);
        if (!$component) {
            throw new Exception('Component not found: ' . $id);
        }

        switch ($action) {
            case 'getState':
                return ['state' => $component->getState()];

            case 'setState':
                $component->setState($params);
                self::syncComponent($component);
                return [
                    'state' => $component->getState(),
                    'html' => $component->render()
                ];

            case 'executeMethod':
                $methodName = $params['method'] ?? '';
                $methodParams = $params['params'] ?? [];

                // Проверяем, существует ли метод у компонента
                $methods = $component->getJSMethods();
                if (!isset($methods[$methodName])) {
                    throw new Exception('Method not found: ' . $methodName);
                }

                // Ищем PHP-обработчик для метода
                $phpHandlerName = 'handle' . ucfirst($methodName);
                $result = null;

                if (method_exists($component, $phpHandlerName)) {
                    try {
                        // Вызываем PHP-обработчик
                        $result = call_user_func_array(
                            [$component, $phpHandlerName],
                            [$methodParams, $_REQUEST]
                        );
                    } catch (Throwable $e) {
                        throw new Exception('Error executing method handler: ' . $e->getMessage());
                    }
                }

                self::syncComponent($component);
                return [
                    'state' => $component->getState(),
                    'html' => $component->render(),
                    'result' => $result
                ];

            default:
                throw new Exception('Unknown action: ' . $action);
        }
    }

    /**
     * Проверка CSRF-токена для защиты от CSRF-атак
     *
     * @param array $data Данные запроса
     * @throws Exception Если токен недействителен
     */
    public static function verifyCsrfToken($data) {
        // Пропускаем проверку, если CSRF-защита отключена
        if (defined('ATOMIC_DISABLE_CSRF') && ATOMIC_DISABLE_CSRF) {
            return;
        }

        // Проверяем наличие CSRF-токена
        $csrfToken = $data['csrf_token'] ?? null;

        // Если токен отсутствует, проверяем заголовок (без учета регистра)
        if (!$csrfToken) {
            $headers = self::getAllHeaders();
            foreach ($headers as $name => $value) {
                if (strcasecmp($name, 'X-CSRF-Token') === 0) {
                    $csrfToken = $value;
                    break;
                }
            }
        }

        // Если сессия не активна, стартуем её
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        // Проверяем токен (hash_equals защищает от timing-атак)
        if (!$csrfToken || !isset($_SESSION['atomic_csrf_token']) ||
            !hash_equals($_SESSION['atomic_csrf_token'], (string) $csrfToken)) {

            throw new Exception('Invalid CSRF token');
        }
    }

    /**
     * Получение всех HTTP-заголовков (кроссплатформенная замена для getallheaders)
     *
     * @return array Массив заголовков
     */
    public static function getAllHeaders() {
        if (function_exists('getallheaders')) {
            // @codeCoverageIgnoreStart
            return getallheaders();
            // @codeCoverageIgnoreEnd
        }

        $headers = [];
        foreach ($_SERVER as $name => $value) {
            if (substr($name, 0, 5) === 'HTTP_') {
                $name = str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($name, 5)))));
                $headers[$name] = $value;
            } else if ($name === 'CONTENT_TYPE' || $name === 'CONTENT_LENGTH') {
                $name = str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', $name))));
                $headers[$name] = $value;
            }
        }

        return $headers;
    }

    /**
     * Создание CSRF-токена и сохранение его в сессии
     *
     * @return string CSRF-токен
     */
    public static function generateCsrfToken() {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        if (!isset($_SESSION['atomic_csrf_token'])) {
            $_SESSION['atomic_csrf_token'] = bin2hex(random_bytes(32));
        }

        return $_SESSION['atomic_csrf_token'];
    }

    /**
     * Проверка совместимости с версией PHP
     *
     * @return bool Совместимость с текущей версией PHP
     */
    public static function checkPhpCompatibility() {
        $minVersion = '7.2.0';

        if (version_compare(PHP_VERSION, $minVersion, '<')) {
            // @codeCoverageIgnoreStart
            trigger_error(
                'AtomicReact requires PHP version ' . $minVersion . ' or higher. Current version: ' . PHP_VERSION,
                E_USER_WARNING
            );
            return false;
            // @codeCoverageIgnoreEnd
        }

        return true;
    }

    // Базовые модули всегда идут до atomic.js: atomic.js кэширует их при старте.
    private static function renderBaseScripts() {
        $baseUrl = self::getBaseUrl();
        return [
            "<script src='{$baseUrl}/js/virtual-dom.js'></script>",
            "<script src='{$baseUrl}/js/reactive.js'></script>",
            "<script src='{$baseUrl}/js/component-lifecycle.js'></script>",
            "<script src='{$baseUrl}/js/client-renderer.js'></script>"
        ];
    }

    // Метод для включения модулей с использованием URL вместо пути
    public static function renderClientLib() {
        $baseUrl = self::getBaseUrl();
        $scripts = self::renderBaseScripts();
        $scripts[] = "<script src='{$baseUrl}/js/atomic.js'></script>";
        return implode("\n", $scripts);
    }

    // Метод для включения всех модулей фреймворка
    public static function renderFullLib() {
        $baseUrl = self::getBaseUrl();
        $scripts = self::renderBaseScripts();
        $modules = [
            'state-management.js',
            'router.js',
            'i18n.js',
            'styles.js',
            'animations.js',
            'form-binding.js',
            'hydration.js'
        ];
        foreach ($modules as $module) {
            $scripts[] = "<script src='{$baseUrl}/js/{$module}'></script>";
        }
        $scripts[] = "<script src='{$baseUrl}/js/atomic.js'></script>";
        return implode("\n", $scripts);
    }

    // Метод для включения только необходимых модулей
    public static function renderModules($modules = []) {
        $baseUrl = self::getBaseUrl();
        $scripts = self::renderBaseScripts();

        $availableModules = [
            'store' => 'state-management.js',
            'router' => 'router.js',
            'i18n' => 'i18n.js',
            'styles' => 'styles.js',
            'animations' => 'animations.js',
            'forms' => 'form-binding.js',
            'devtools' => 'devtools.js',
            'hydration' => 'hydration.js'
        ];

        foreach ($modules as $module) {
            if (isset($availableModules[$module])) {
                $scripts[] = "<script src='{$baseUrl}/js/{$availableModules[$module]}'></script>";
            }
        }

        // atomic.js подключается последним, чтобы увидеть все модули
        $scripts[] = "<script src='{$baseUrl}/js/atomic.js'></script>";

        return implode("\n", $scripts);
    }
}

// Проверка совместимости с текущей версией PHP
AtomicReact::checkPhpCompatibility();
// Инициализация конфигурации при загрузке файла
AtomicReact::init();
