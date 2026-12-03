<?php

use PHPUnit\Framework\TestCase;

class AtomicReactTest extends TestCase {
    protected function setUp(): void {
        atomic_reset_statics();
    }

    public function testComponentStatePropsTemplateAndBaseRender() {
        $component = new AtomicComponent(['title' => 'T'], ['count' => 1]);
        $this->assertSame(['title' => 'T'], $component->getProps());
        $this->assertSame(['count' => 1], $component->getState());
        $this->assertSame($component, $component->setState(['other' => 2]));
        $this->assertSame(2, $component->getState()['other']);
        $this->assertSame('', $component->render());
        $this->assertSame([], $component->getJSMethods());
        $this->assertSame($component, $component->setTemplate('<div></div>'));
        $this->assertSame('<div></div>', $component->getTemplate());
        $this->assertStringStartsWith('atomic_', $component->getId());
    }

    public function testToHtmlWrapsRenderAndEscapesState() {
        $component = new SampleComponent([], ['count' => 3, 'html' => '</script>']);
        $html = $component->toHTML();
        $this->assertStringContainsString("<div id='{$component->getId()}' data-atomic-component>", $html);
        $this->assertStringContainsString('<div class="sample">3</div>', $html);
        $this->assertStringContainsString('AtomicReact.createComponent', $html);
        $this->assertStringContainsString('\\u003C\\/script\\u003E', $html);
        $this->assertStringContainsString('ping', $html);
    }

    public function testInitWithConfigAndGetters() {
        $config = AtomicReact::init(['basePath' => 'C:/tmp/', 'baseUrl' => 'https://example.test/']);
        $this->assertSame('C:/tmp', AtomicReact::getBasePath());
        $this->assertSame('https://example.test', AtomicReact::getBaseUrl());
        $this->assertSame('https://example.test/', $config['baseUrl']);
    }

    public function testInitUsesConfigClassAndDefaultUrl() {
        $config = AtomicReact::init();
        $this->assertSame(realpath(__DIR__ . '/../..'), AtomicReact::getBasePath());
        $this->assertSame('1.0.0', $config['version']);

        $reflection = new ReflectionClass(AtomicReact::class);
        $property = $reflection->getProperty('baseUrl');
        $property->setValue(null, '');
        $_SERVER['SCRIPT_NAME'] = '/sub/index.php';
        $this->assertSame('/sub', AtomicReact::getBaseUrl());
    }

    public function testRegisterGetAndSessionRestore() {
        $component = new SampleComponent([], ['count' => 1]);
        $this->assertSame($component, AtomicReact::registerComponent($component));
        $this->assertSame($component, AtomicReact::getComponent($component->getId()));

        $reflection = new ReflectionClass(AtomicReact::class);
        $property = $reflection->getProperty('components');
        $property->setValue(null, []);

        $restored = AtomicReact::getComponent($component->getId());
        $this->assertInstanceOf(SampleComponent::class, $restored);
        $this->assertSame(1, $restored->getState()['count']);
        $this->assertNull(AtomicReact::getComponent('missing'));
    }

    public function testGetComponentRejectsMissingOrInvalidClass() {
        $_SESSION['atomic_components']['bad'] = ['class' => 'MissingClass', 'props' => [], 'state' => []];
        $this->expectException(Exception::class);
        AtomicReact::getComponent('bad');
    }

    public function testGetComponentRejectsNonAtomicClass() {
        $_SESSION['atomic_components']['bad'] = ['class' => stdClass::class, 'props' => [], 'state' => []];
        $this->expectException(Exception::class);
        AtomicReact::getComponent('bad');
    }

    public function testSyncComponentPersistsState() {
        $component = new SampleComponent([], ['count' => 1]);
        AtomicReact::registerComponent($component);
        $component->setState(['count' => 5]);
        AtomicReact::syncComponent($component);
        $reflection = new ReflectionClass(AtomicReact::class);
        $property = $reflection->getProperty('components');
        $property->setValue(null, []);
        $this->assertSame(5, AtomicReact::getComponent($component->getId())->getState()['count']);
    }

    public function testCsrfTokenGenerationAndVerification() {
        $token = AtomicReact::generateCsrfToken();
        $this->assertSame($token, AtomicReact::generateCsrfToken());
        $this->assertSame($token, $_SESSION['atomic_csrf_token']);
        AtomicReact::verifyCsrfToken(['csrf_token' => $token]);

        $_SERVER['HTTP_X_CSRF_TOKEN'] = $token;
        AtomicReact::verifyCsrfToken([]);
        unset($_SERVER['HTTP_X_CSRF_TOKEN']);

        $this->expectException(Exception::class);
        AtomicReact::verifyCsrfToken(['csrf_token' => 'wrong']);
    }

    public function testCsrfStartsWithInactiveSession() {
        session_write_close();
        $token = AtomicReact::generateCsrfToken();
        $this->assertSame(PHP_SESSION_ACTIVE, session_status());
        AtomicReact::verifyCsrfToken(['csrf_token' => $token]);
    }

    public function testCsrfVerificationStartsInactiveSession() {
        $token = AtomicReact::generateCsrfToken();
        session_write_close();
        AtomicReact::verifyCsrfToken(['csrf_token' => $token]);
        $this->assertSame(PHP_SESSION_ACTIVE, session_status());
    }

    public function testRegisterComponentStartsInactiveSession() {
        session_write_close();
        $component = new SampleComponent();
        AtomicReact::registerComponent($component);
        $this->assertSame(PHP_SESSION_ACTIVE, session_status());
    }

    public function testInitLoadsComponentsBootstrap() {
        $directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'atomic-bootstrap-' . uniqid();
        mkdir($directory);
        file_put_contents($directory . '/components.php', '<?php class BootstrapComponent {}');
        AtomicReact::init(['basePath' => $directory, 'baseUrl' => 'http://localhost']);
        $this->assertTrue(class_exists('BootstrapComponent'));
        unlink($directory . '/components.php');
        rmdir($directory);
        AtomicReact::init();
    }

    public function testCsrfCanBeDisabled() {
        if (!defined('ATOMIC_DISABLE_CSRF')) {
            define('ATOMIC_DISABLE_CSRF', true);
        }
        AtomicReact::verifyCsrfToken([]);
        $this->assertTrue(ATOMIC_DISABLE_CSRF);
    }

    public function testGetAllHeadersFallsBackToServerValues() {
        $_SERVER['HTTP_X_TEST'] = 'yes';
        $_SERVER['CONTENT_TYPE'] = 'application/json';
        $headers = AtomicReact::getAllHeaders();
        $this->assertSame('yes', $headers['X-Test']);
        $this->assertSame('application/json', $headers['Content-Type']);
    }

    public function testHandleAjaxRequestActions() {
        $component = AtomicReact::registerComponent(new SampleComponent([], ['count' => 0]));
        $token = AtomicReact::generateCsrfToken();
        $id = $component->getId();

        $result = AtomicReact::handleAjaxRequest(['id' => $id, 'action' => 'getState', 'csrf_token' => $token]);
        $this->assertSame(0, $result['state']['count']);

        $result = AtomicReact::handleAjaxRequest(['id' => $id, 'action' => 'setState', 'params' => ['count' => 4], 'csrf_token' => $token]);
        $this->assertSame(4, $result['state']['count']);
        $this->assertStringContainsString('<div class="sample">4</div>', $result['html']);

        $result = AtomicReact::handleAjaxRequest([
            'id' => $id,
            'action' => 'executeMethod',
            'params' => ['method' => 'ping', 'params' => ['x' => 1]],
            'csrf_token' => $token
        ]);
        $this->assertSame(5, $result['state']['count']);
        $this->assertSame(['x' => 1], $result['result']['params']);

        $result = AtomicReact::handleAjaxRequest([
            'id' => $id,
            'action' => 'executeMethod',
            'params' => ['method' => 'withoutHandler'],
            'csrf_token' => $token
        ]);
        $this->assertNull($result['result']);
    }

    public function testHandleAjaxRequestErrors() {
        $token = AtomicReact::generateCsrfToken();
        $this->expectException(Exception::class);
        AtomicReact::handleAjaxRequest(['id' => 'missing', 'action' => 'getState', 'csrf_token' => $token]);
    }

    public function testHandleAjaxRequestInvalidData() {
        $this->expectException(Exception::class);
        AtomicReact::handleAjaxRequest(null);
    }

    public function testHandleAjaxRequestUnknownAction() {
        $component = AtomicReact::registerComponent(new SampleComponent());
        $token = AtomicReact::generateCsrfToken();
        $this->expectException(Exception::class);
        AtomicReact::handleAjaxRequest(['id' => $component->getId(), 'action' => 'nope', 'csrf_token' => $token]);
    }

    public function testHandleAjaxRequestUnknownMethodAndThrowingHandler() {
        $component = AtomicReact::registerComponent(new SampleComponent());
        $token = AtomicReact::generateCsrfToken();
        try {
            AtomicReact::handleAjaxRequest([
                'id' => $component->getId(),
                'action' => 'executeMethod',
                'params' => ['method' => 'missing'],
                'csrf_token' => $token
            ]);
            $this->fail('Expected unknown method exception');
        } catch (Exception $error) {
            $this->assertStringContainsString('Method not found', $error->getMessage());
        }

        $throwing = AtomicReact::registerComponent(new ThrowingComponent());
        $this->expectException(Exception::class);
        AtomicReact::handleAjaxRequest([
            'id' => $throwing->getId(),
            'action' => 'executeMethod',
            'params' => ['method' => 'fail'],
            'csrf_token' => $token
        ]);
    }

    public function testRenderLibraryHelpers() {
        $this->assertStringContainsString('virtual-dom.js', AtomicReact::renderClientLib());
        $full = AtomicReact::renderFullLib();
        $this->assertStringContainsString('state-management.js', $full);
        $this->assertStringContainsString('atomic.js', $full);
        $modules = AtomicReact::renderModules(['store', 'router', 'missing']);
        $this->assertStringContainsString('state-management.js', $modules);
        $this->assertStringContainsString('router.js', $modules);
        $this->assertStringNotContainsString('missing', $modules);
    }

    public function testCompatibilityCheck() {
        $this->assertTrue(AtomicReact::checkPhpCompatibility());
    }
}
