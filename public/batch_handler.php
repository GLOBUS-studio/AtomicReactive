<?php
/**
 * Публичный обработчик пакетных запросов для AtomicReact.
 * Делегирует в корневой batch_handler.php, чтобы не дублировать логику.
 */

define('ATOMIC_ROOT', dirname(__DIR__));

require_once ATOMIC_ROOT . '/batch_handler.php';
