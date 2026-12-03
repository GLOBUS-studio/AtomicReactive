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
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        
        // Базовый путь из URL
        $basePath = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
        $basePath = rtrim($basePath, '/');

        return "$protocol://$host$basePath";
    }
    
    /**
     * Автоматическое определение пути к библиотеке
     * на основе расположения файла config.php
     */
    public static function autodetectBasePath() {
        return rtrim(__DIR__, '/\\');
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
