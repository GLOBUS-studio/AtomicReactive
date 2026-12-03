<?php

use PHPUnit\Framework\TestCase;

class PhpHandlersTest extends TestCase {
    protected function setUp(): void {
        atomic_reset_statics();
    }

    public function testExecuteMethodSuccess() {
        $component = AtomicReact::registerComponent(new HandlerComponent([], ['value' => '']));
        $result = AtomicPHPHandler::executeMethod($component->getId(), 'greet', ['x' => 1]);
        $this->assertTrue($result['ok']);
        $this->assertSame('server', $component->getState()['value']);
    }

    public function testExecuteMethodErrors() {
        $this->expectException(Exception::class);
        AtomicPHPHandler::executeMethod('missing', 'greet');
    }

    public function testExecuteMethodRequiresRegisteredMethodAndHandler() {
        $component = AtomicReact::registerComponent(new SampleComponent());
        try {
            AtomicPHPHandler::executeMethod($component->getId(), 'missing');
            $this->fail('Expected missing method');
        } catch (Exception $error) {
            $this->assertStringContainsString('not registered', $error->getMessage());
        }

        try {
            AtomicPHPHandler::executeMethod($component->getId(), 'withoutHandler');
            $this->fail('Expected missing handler');
        } catch (Exception $error) {
            $this->assertStringContainsString('handler not found', $error->getMessage());
        }
    }

    public function testExecuteMethodWrapsHandlerErrors() {
        $component = AtomicReact::registerComponent(new ThrowingComponent());
        $this->expectException(Exception::class);
        AtomicPHPHandler::executeMethod($component->getId(), 'fail');
    }

    public function testExecuteBatchValidation() {
        $this->expectException(Exception::class);
        AtomicPHPHandler::executeBatch('bad');
    }

    public function testExecuteBatchSizeAndTimeLimits() {
        try {
            AtomicPHPHandler::executeBatch([[], []], 1);
            $this->fail('Expected size limit');
        } catch (Exception $error) {
            $this->assertStringContainsString('exceeds limit', $error->getMessage());
        }

        $results = AtomicPHPHandler::executeBatch([
            ['id' => 'x', 'action' => 'getState']
        ], 20, -1);
        $this->assertSame(429, $results[0]['status']);
    }

    public function testExecuteBatchActions() {
        $component = AtomicReact::registerComponent(new SampleComponent([], ['count' => 1]));
        $id = $component->getId();

        $results = AtomicPHPHandler::executeBatch([
            ['id' => $id, 'action' => 'getState'],
            ['id' => $id, 'action' => 'setState', 'params' => ['count' => 2]],
            ['id' => $id, 'action' => 'executeMethod', 'params' => ['method' => 'ping', 'params' => []]],
            ['id' => $id, 'action' => 'executeMethod', 'params' => []],
            ['id' => $id, 'action' => 'nope'],
            ['id' => 'missing', 'action' => 'getState'],
            ['bad' => true]
        ]);

        $this->assertSame(1, $results[0]['state']['count']);
        $this->assertSame(2, $results[1]['state']['count']);
        $this->assertSame(3, $results[2]['state']['count']);
        $this->assertSame(400, $results[3]['status']);
        $this->assertSame(400, $results[4]['status']);
        $this->assertSame(404, $results[5]['status']);
        $this->assertSame(400, $results[6]['status']);
    }

    public function testExecuteBatchMethodError() {
        $component = AtomicReact::registerComponent(new ThrowingComponent());
        $results = AtomicPHPHandler::executeBatch([
            ['id' => $component->getId(), 'action' => 'executeMethod', 'params' => ['method' => 'fail']]
        ]);
        $this->assertSame(500, $results[0]['status']);
        $this->assertStringContainsString('handler failed', $results[0]['error']);
    }

    public function testComponentWithHandlersRendersServerWrapper() {
        $component = new HandlerComponent([], ['value' => '']);
        $html = $component->toHTML();
        $this->assertStringContainsString('AtomicReact.sendToServer', $html);
        $this->assertStringContainsString('greet', $html);
        $this->assertStringContainsString('clientOnly', $html);
    }
}
