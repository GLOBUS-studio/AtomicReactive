<?php

/**
 * Конфигурация AtomicReact
 */
class AtomicReactConfig {
    /**
     * Определение базового URL для JavaScript файлов
     */
    public static function getBaseUrl() {
        // Определяем текущий протокол (http/https)
        $protocol = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http';
        
        // Определяем хост
        $host = $_SERVER['HTTP_HOST'] ?? '';
        
        // Базовый путь из URL
        $basePath = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');
        
        return "$protocol://$host$basePath";
    }
    
    /**
     * Автоматическое определение пути к библиотеке
     * на основе расположения файла config.php
     */
    public static function autodetectBasePath() {
        // Получаем абсолютный путь к директории с этим файлом
        $configDir = __DIR__;
        
        // Удаляем обратную косую черту в конце пути, если она есть
        return rtrim($configDir, '/\\');
    }
    
    /**
     * Получение конфигурации для использования в проекте
     */
    public static function getConfig() {
        return [
            'basePath' => self::autodetectBasePath(),
            'baseUrl' => self::getBaseUrl(),
            'debug' => true,
            'version' => '1.0.0'
        ];
    }
}

// Автоматически устанавливаем базовый путь для AtomicReact, если класс загружен
if (class_exists('AtomicReact')) {
    AtomicReact::setBasePath(AtomicReactConfig::autodetectBasePath());
}
