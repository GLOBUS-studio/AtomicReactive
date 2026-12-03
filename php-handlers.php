<?php
/**
 * PHP handlers and batch execution for AtomicReact.
 */

class AtomicPHPHandler {
    public static function executeMethod($componentId, $method, $params = [], $context = null) {
        $component = AtomicReact::getComponent($componentId);
        if (!$component) {
            throw new Exception("Component not found: {$componentId}");
        }

        $methods = $component->getJSMethods();
        if (!isset($methods[$method])) {
            throw new Exception("Method not registered: {$method}");
        }

        $handler = 'handle' . ucfirst($method);
        if (!method_exists($component, $handler) || !is_callable([$component, $handler])) {
            throw new Exception("PHP handler not found: {$handler}");
        }

        try {
            return call_user_func_array([$component, $handler], [$params, $context]);
        } catch (Throwable $error) {
            throw new Exception("Error executing handler: {$error->getMessage()}", 0, $error);
        }
    }

    public static function executeBatch($batch, $batchLimit = 20, $timeLimit = 30) {
        if (!is_array($batch)) {
            throw new Exception('Invalid batch format: must be an array');
        }
        if (count($batch) > $batchLimit) {
            throw new Exception("Batch size exceeds limit: {$batchLimit}");
        }

        $results = [];
        $start = microtime(true);

        foreach ($batch as $index => $request) {
            if (microtime(true) - $start > $timeLimit) {
                $results[$index] = ['error' => 'Batch execution time limit exceeded', 'status' => 429];
                continue;
            }
            if (!isset($request['id'], $request['action'])) {
                $results[$index] = ['error' => 'Invalid request format', 'status' => 400];
                continue;
            }

            $component = AtomicReact::getComponent($request['id']);
            if (!$component) {
                $results[$index] = ['error' => "Component not found: {$request['id']}", 'status' => 404];
                continue;
            }

            $params = $request['params'] ?? [];

            switch ($request['action']) {
                case 'getState':
                    $results[$index] = ['state' => $component->getState()];
                    break;
                case 'setState':
                    $component->setState($params);
                    AtomicReact::syncComponent($component);
                    $results[$index] = ['state' => $component->getState(), 'html' => $component->render()];
                    break;
                case 'executeMethod':
                    $method = $params['method'] ?? '';
                    if ($method === '') {
                        $results[$index] = ['error' => 'Method name not specified', 'status' => 400];
                        break;
                    }
                    try {
                        $result = self::executeMethod($request['id'], $method, $params['params'] ?? []);
                        AtomicReact::syncComponent($component);
                        $results[$index] = [
                            'state' => $component->getState(),
                            'html' => $component->render(),
                            'result' => $result
                        ];
                    } catch (Throwable $error) {
                        $results[$index] = ['error' => $error->getMessage(), 'status' => 500];
                    }
                    break;
                default:
                    $results[$index] = ['error' => "Unknown action: {$request['action']}", 'status' => 400];
            }
        }

        return $results;
    }
}

class AtomicComponentWithHandlers extends AtomicComponent {
    protected function generateJS() {
        $methods = $this->getJSMethods();
        $code = '';

        foreach ($methods as $method => $javascript) {
            $handler = 'handle' . ucfirst($method);
            $name = json_encode((string) $method);

            if (method_exists($this, $handler)) {
                $id = json_encode($this->id);
                $code .= "{$name}: function(params, event) {
                    AtomicReact.sendToServer({$id}, 'executeMethod', {
                        method: {$name},
                        params: params || {}
                    }).then(function(response) {
                        if (response && response.state) this.setState(response.state);
                    }.bind(this)).catch(function(error) {
                        console.error('PHP handler failed:', error);
                    });
                    ({$javascript}).call(this, params, event);
                },";
            } else {
                $code .= "{$name}: {$javascript},";
            }
        }

        $state = json_encode(
            $this->state,
            JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
        );
        $id = json_encode($this->id);

        return "<script>
            document.addEventListener('DOMContentLoaded', function() {
                AtomicReact.createComponent(
                    {$id},
                    document.getElementById({$id}).innerHTML,
                    {$state},
                    { {$code} }
                );
            });
        </script>";
    }
}
