<?php

require_once __DIR__ . '/../../AtomicReact.php';
require_once __DIR__ . '/../../auth.php';
require_once __DIR__ . '/../../php-handlers.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}
$_SESSION = [];

class SampleComponent extends AtomicComponent {
    public function render() {
        return '<div class="sample">' . ($this->state['count'] ?? 0) . '</div>';
    }

    public function getJSMethods() {
        return [
            'ping' => 'function() {}',
            'withoutHandler' => 'function() {}'
        ];
    }

    public function handlePing($params = [], $context = null) {
        $this->state['count'] = ($this->state['count'] ?? 0) + 1;
        return ['params' => $params, 'context' => $context];
    }
}

class ThrowingComponent extends SampleComponent {
    public function getJSMethods() {
        return ['fail' => 'function() {}'];
    }

    public function handleFail($params = [], $context = null) {
        throw new RuntimeException('handler failed');
    }
}

class HandlerComponent extends AtomicComponentWithHandlers {
    public function render() {
        return '<div class="handlers">' . ($this->state['value'] ?? '') . '</div>';
    }

    public function getJSMethods() {
        return [
            'greet' => 'function() { this.state.value = "client"; }',
            'clientOnly' => 'function() { this.state.value = "only"; }'
        ];
    }

    public function handleGreet($params = [], $context = null) {
        $this->state['value'] = 'server';
        return ['ok' => true];
    }
}

function atomic_reset_statics() {
    $reflection = new ReflectionClass(AtomicReact::class);
    foreach (['components', 'config', 'baseUrl'] as $name) {
        if ($reflection->hasProperty($name)) {
            $property = $reflection->getProperty($name);
            $property->setValue(null, $name === 'components' ? [] : null);
        }
    }
    $_SESSION = [];
}

function auth_reset_statics() {
    $reflection = new ReflectionClass(AtomicAuth::class);
    foreach (['authTokens', 'authUsers', 'initialized', 'sessionSecret'] as $name) {
        if ($reflection->hasProperty($name)) {
            $property = $reflection->getProperty($name);
            $property->setValue(null, $name === 'authTokens' || $name === 'authUsers' ? [] : ($name === 'initialized' ? false : ''));
        }
    }
    $_SESSION = [];
}

function temp_users_file(array $users): string {
    $file = tempnam(sys_get_temp_dir(), 'atomic-users-');
    file_put_contents($file, json_encode($users));
    return $file;
}
