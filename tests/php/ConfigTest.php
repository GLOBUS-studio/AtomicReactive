<?php

use PHPUnit\Framework\TestCase;

class ConfigTest extends TestCase {
    public function testBaseUrlUsesProtocolHostAndScriptDirectory() {
        $_SERVER['HTTPS'] = 'on';
        $_SERVER['HTTP_HOST'] = 'example.test';
        $_SERVER['SCRIPT_NAME'] = '/app/index.php';
        $this->assertSame('https://example.test/app', AtomicReactConfig::getBaseUrl());

        unset($_SERVER['HTTPS']);
        $_SERVER['SCRIPT_NAME'] = '/index.php';
        $this->assertSame('http://example.test', AtomicReactConfig::getBaseUrl());
    }

    public function testAutodetectAndConfigArray() {
        $this->assertSame(realpath(__DIR__ . '/../..'), AtomicReactConfig::autodetectBasePath());
        $config = AtomicReactConfig::getConfig();
        $this->assertSame(AtomicReactConfig::autodetectBasePath(), $config['basePath']);
        $this->assertSame('1.0.0', $config['version']);
        $this->assertTrue($config['debug']);
    }
}
