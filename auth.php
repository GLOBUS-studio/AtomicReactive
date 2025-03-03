<?php
/**
 * Механизм авторизации и аутентификации для защиты API AtomicReact
 */

class AtomicAuth {
    private static $authTokens = [];
    private static $sessionSecret = '';
    private static $authUsers = [];
    private static $initialized = false;
    
    /**
     * Инициализация механизма аутентификации с улучшенной безопасностью
     * 
     * @param array $options Параметры инициализации
     */
    public static function init($options = []) {
        // Настройка секретного ключа для сессий
        self::$sessionSecret = $options['secret'] ?? self::generateSecret();
        
        // Загрузка списка пользователей, если указан файл
        if (isset($options['usersFile']) && file_exists($options['usersFile'])) {
            self::$authUsers = json_decode(file_get_contents($options['usersFile']), true) ?? [];
        }
        
        // Настройка сессии, если не была инициализирована
        if (session_status() === PHP_SESSION_NONE) {
            // Улучшаем безопасность сессии
            ini_set('session.cookie_httponly', 1);
            
            // Если доступно HTTPS, используем Secure cookie
            if (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on') {
                ini_set('session.cookie_secure', 1);
            }
            
            // Используем строгую проверку SameSite для предотвращения CSRF
            if (PHP_VERSION_ID >= 70300) {
                session_set_cookie_params([
                    'samesite' => 'Strict'
                ]);
            }
            
            session_start();
        }
        
        // Восстановление авторизации из сессии
        self::restoreAuth();
        
        self::$initialized = true;
    }
    
    /**
     * Генерация секретного ключа
     * 
     * @return string Случайный секретный ключ
     */
    private static function generateSecret() {
        return bin2hex(random_bytes(32));
    }
    
    /**
     * Безопасное восстановление авторизации из сессии
     */
    private static function restoreAuth() {
        if (isset($_SESSION['atomic_auth'])) {
            // Получаем токены из сессии
            $encryptedTokens = $_SESSION['atomic_auth'];
            
            // Проверяем формат данных
            if (is_array($encryptedTokens)) {
                // Расшифровываем токены, если они были зашифрованы
                if (isset($encryptedTokens['encrypted']) && $encryptedTokens['encrypted'] === true) {
                    try {
                        // Расшифровка токенов (упрощенный пример)
                        // В реальном приложении используйте надежное шифрование
                        $tokenData = $encryptedTokens['data'] ?? '{}';
                        self::$authTokens = json_decode($tokenData, true) ?? [];
                    } catch (Exception $e) {
                        error_log('Error decrypting auth tokens: ' . $e->getMessage());
                        self::$authTokens = [];
                    }
                } else {
                    // Обратная совместимость со старым форматом
                    self::$authTokens = $encryptedTokens;
                }
                
                // Очистка просроченных токенов
                self::cleanExpiredTokens();
            }
        }
    }
    
    /**
     * Удаление просроченных токенов
     */
    private static function cleanExpiredTokens() {
        $now = time();
        foreach (self::$authTokens as $token => $data) {
            if (isset($data['expires']) && $data['expires'] < $now) {
                unset(self::$authTokens[$token]);
            }
        }
    }
    
    /**
     * Защищенное сохранение токенов в сессию
     */
    private static function saveTokensToSession() {
        // В реальном приложении здесь должно быть шифрование данных
        $_SESSION['atomic_auth'] = [
            'encrypted' => false, // В продакшене установите true и реализуйте шифрование
            'data' => json_encode(self::$authTokens),
            'updated' => time()
        ];
    }
    
    /**
     * Авторизация пользователя с улучшенной безопасностью
     * 
     * @param string $username Имя пользователя
     * @param string $password Пароль
     * @return array Результат авторизации
     */
    public static function login($username, $password) {
        // Проверка инициализации
        if (!self::$initialized) {
            self::init();
        }
        
        // Защита от атак перебором
        self::protectBruteForce($username);
        
        // Проверка наличия пользователя
        if (!isset(self::$authUsers[$username])) {
            return [
                'success' => false,
                'error' => 'Invalid credentials'
            ];
        }
        
        // Проверка пароля
        $user = self::$authUsers[$username];
        if (!password_verify($password, $user['password'])) {
            // Записываем неудачную попытку входа
            $_SESSION['login_attempts'][$username] = ($_SESSION['login_attempts'][$username] ?? 0) + 1;
            $_SESSION['last_attempt_time'] = time();
            
            return [
                'success' => false,
                'error' => 'Invalid credentials'
            ];
        }
        
        // Очистка счетчика неудачных попыток
        if (isset($_SESSION['login_attempts'][$username])) {
            unset($_SESSION['login_attempts'][$username]);
        }
        
        // Генерация токена с повышенной энтропией
        $token = bin2hex(random_bytes(32)); // Увеличиваем с 16 до 32 байт
        $expires = time() + ($user['tokenTTL'] ?? 3600);
        
        // Сохранение токена
        self::$authTokens[$token] = [
            'username' => $username,
            'expires' => $expires,
            'roles' => $user['roles'] ?? [],
            'created' => time(),
            'ip' => $_SERVER['REMOTE_ADDR'] ?? '', // Записываем IP для дополнительной проверки
            'user_agent' => $_SERVER['HTTP_USER_AGENT'] ?? '' // Записываем User-Agent
        ];
        
        // Сохранение токенов в сессии
        self::saveTokensToSession();
        
        return [
            'success' => true,
            'token' => $token,
            'expires' => $expires,
            'username' => $username,
            'roles' => $user['roles'] ?? []
        ];
    }
    
    /**
     * Защита от атак методом перебора
     * 
     * @param string $username Имя пользователя
     * @throws Exception Если превышено количество попыток
     */
    private static function protectBruteForce($username) {
        // Инициализация счетчиков
        if (!isset($_SESSION['login_attempts'])) {
            $_SESSION['login_attempts'] = [];
        }
        
        $attempts = $_SESSION['login_attempts'][$username] ?? 0;
        $lastAttemptTime = $_SESSION['last_attempt_time'] ?? 0;
        $now = time();
        
        // Если прошло больше 15 минут, сбрасываем счетчик
        if ($now - $lastAttemptTime > 900) {
            $_SESSION['login_attempts'][$username] = 0;
            return;
        }
        
        // Ограничение количества попыток
        if ($attempts >= 5) {
            // Вычисляем оставшееся время блокировки
            $remainingTime = 900 - ($now - $lastAttemptTime);
            
            throw new Exception("Too many login attempts. Please try again in " . 
                ceil($remainingTime / 60) . " minutes.");
        }
    }
    
    /**
     * Выход пользователя (удаление токена)
     * 
     * @param string $token Токен для удаления
     * @return bool Результат операции
     */
    public static function logout($token) {
        // Проверка инициализации
        if (!self::$initialized) {
            self::init();
        }
        
        // Удаление токена, если он существует
        if (isset(self::$authTokens[$token])) {
            unset(self::$authTokens[$token]);
            $_SESSION['atomic_auth'] = self::$authTokens;
            return true;
        }
        
        return false;
    }
    
    /**
     * Проверка валидности токена
     * 
     * @param string $token Токен для проверки
     * @return bool|array Данные пользователя или FALSE
     */
    public static function validateToken($token) {
        // Проверка инициализации
        if (!self::$initialized) {
            self::init();
        }
        
        // Проверка наличия токена
        if (!isset(self::$authTokens[$token])) {
            return false;
        }
        
        $tokenData = self::$authTokens[$token];
        
        // Проверка срока действия токена
        if ($tokenData['expires'] < time()) {
            // Токен просрочен, удаляем его
            unset(self::$authTokens[$token]);
            $_SESSION['atomic_auth'] = self::$authTokens;
            return false;
        }
        
        // Токен действителен
        return $tokenData;
    }
    
    /**
     * Проверка доступа для текущего пользователя
     * 
     * @param string $permission Требуемое разрешение
     * @param string $token Токен авторизации
     * @return bool Разрешен ли доступ
     */
    public static function checkPermission($permission, $token = null) {
        // Проверка инициализации
        if (!self::$initialized) {
            self::init();
        }
        
        // Если токен не указан, берем его из заголовка запроса
        if ($token === null) {
            $headers = getallheaders();
            $token = $headers['Authorization'] ?? '';
            
            // Удаляем префикс Bearer, если он есть
            if (strpos($token, 'Bearer ') === 0) {
                $token = substr($token, 7);
            }
        }
        
        // Проверка валидности токена
        $tokenData = self::validateToken($token);
        if (!$tokenData) {
            return false;
        }
        
        // Проверка наличия требуемого разрешения
        if (in_array($permission, $tokenData['roles'])) {
            return true;
        }
        
        // Проверка наличия роли администратора
        if (in_array('admin', $tokenData['roles'])) {
            return true;
        }
        
        return false;
    }
    
    /**
     * Создание защищенного обработчика
     * 
     * @param callable $handler Функция-обработчик
     * @param string $permission Требуемое разрешение
     * @return callable Новый обработчик с проверкой авторизации
     */
    public static function protectHandler($handler, $permission = null) {
        return function($request) use ($handler, $permission) {
            // Если разрешение не указано, доступ открыт
            if ($permission === null) {
                return $handler($request);
            }
            
            // Проверка доступа
            if (!self::checkPermission($permission)) {
                return [
                    'error' => 'Unauthorized',
                    'required_permission' => $permission
                ];
            }
            
            // Если доступ разрешен, выполняем оригинальный обработчик
            return $handler($request);
        };
    }
    
    /**
     * Хеширование пароля для добавления в файл пользователей
     * 
     * @param string $password Пароль для хеширования
     * @return string Хеш пароля
     */
    public static function hashPassword($password) {
        return password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    }
    
    /**
     * Добавление нового пользователя
     * 
     * @param string $username Имя пользователя
     * @param string $password Пароль (будет хешироваться)
     * @param array $roles Роли пользователя
     * @param int $tokenTTL Время жизни токена в секундах
     * @return bool Успешность операции
     */
    public static function addUser($username, $password, $roles = [], $tokenTTL = 3600) {
        // Проверка инициализации
        if (!self::$initialized) {
            self::init();
        }
        
        // Хешируем пароль
        $passwordHash = self::hashPassword($password);
        
        // Добавляем пользователя
        self::$authUsers[$username] = [
            'password' => $passwordHash,
            'roles' => $roles,
            'tokenTTL' => $tokenTTL,
            'created' => time()
        ];
        
        return true;
    }
    
    /**
     * Сохранение списка пользователей в файл
     * 
     * @param string $filePath Путь к файлу для сохранения
     * @return bool Успешность операции
     */
    public static function saveUsersToFile($filePath) {
        try {
            $json = json_encode(self::$authUsers, JSON_PRETTY_PRINT);
            return file_put_contents($filePath, $json) !== false;
        } catch (Exception $e) {
            error_log("Error saving users file: " . $e->getMessage());
            return false;
        }
    }
    
    /**
     * Загрузка списка пользователей из файла
     * 
     * @param string $filePath Путь к файлу с пользователями
     * @return bool Успешность операции
     */
    public static function loadUsersFromFile($filePath) {
        if (!file_exists($filePath)) {
            return false;
        }
        
        try {
            $data = json_decode(file_get_contents($filePath), true);
            if ($data) {
                self::$authUsers = $data;
                return true;
            }
        } catch (Exception $e) {
            error_log("Error loading users file: " . $e->getMessage());
        }
        
        return false;
    }
    
    /**
     * Создание обработчика API авторизации
     * 
     * @return callable Функция-обработчик API авторизации
     */
    public static function createAuthHandler() {
        return function($request) {
            $action = $request['action'] ?? '';
            
            switch ($action) {
                case 'login':
                    $username = $request['username'] ?? '';
                    $password = $request['password'] ?? '';
                    return self::login($username, $password);
                
                case 'logout':
                    $token = $request['token'] ?? '';
                    return ['success' => self::logout($token)];
                
                case 'validate':
                    $token = $request['token'] ?? '';
                    $data = self::validateToken($token);
                    return [
                        'valid' => $data !== false,
                        'data' => $data ? [
                            'username' => $data['username'],
                            'roles' => $data['roles'],
                            'expires' => $data['expires']
                        ] : null
                    ];
                
                default:
                    return ['error' => 'Unknown action', 'action' => $action];
            }
        };
    }
}