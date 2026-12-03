# PHP backend

The PHP side turns a rendered component into a server-managed object. It can return state, update state, and run server handlers from browser events.

The backend is educational. Read [Security notes](08-security.md) before exposing it.

## Files

```text
AtomicReact.php            Component base class and facade
auth.php                   Session auth, tokens, roles
php-handlers.php           Method execution and batches
atomic_handler.php         Single request endpoint
batch_handler.php          Batch request endpoint
config.php                 Base path and base URL detection
config/security.php        Batch security settings
tools/create-user.php      User file helper
```

## A minimal component

```php
<?php
require_once 'AtomicReact.php';

class UserComponent extends AtomicComponent {
    public function render() {
        $name = htmlspecialchars($this->state['name'], ENT_QUOTES, 'UTF-8');
        return "<div class='user'>{$name}</div>";
    }

    public function getJSMethods() {
        return [
            'reload' => 'function() {
                AtomicReact.sendToServer("' . $this->id . '", "getState", {});
            }'
        ];
    }
}

$component = AtomicReact::registerComponent(
    new UserComponent([], ['name' => 'Ivan'])
);

echo AtomicReact::renderClientLib();
echo $component->toHTML();
```

`render()` returns HTML. `getJSMethods()` returns a map of method names to JavaScript function source.

## AtomicComponent

```php
class AtomicComponent {
    public function __construct($props = [], $initialState = []);
    public function render();
    public function setState($newState);
    public function getState();
    public function getId();
    public function getProps();
    public function setTemplate($template);
    public function getTemplate();
    public function getJSMethods();
    public function toHTML();
}
```

`toHTML()` returns:

- a CSRF meta tag once per request;
- a host `div` with the component id and `data-atomic-component`;
- the rendered HTML;
- an inline script that calls `AtomicReact.createComponent` on `DOMContentLoaded`.

State is serialized with `JSON_HEX_TAG`, `JSON_HEX_AMP`, `JSON_HEX_APOS`, and `JSON_HEX_QUOT`, which prevents a `</script>` sequence from closing the inline script.

## Session registry

`AtomicReact::registerComponent($component)` stores:

```php
$_SESSION['atomic_components'][$id] = [
    'class' => get_class($component),
    'props' => $component->getProps(),
    'state' => $component->getState()
];
```

On later requests, `getComponent($id)`:

1. Returns an in-memory instance if present.
2. Starts a session if needed.
3. Reads the descriptor.
4. Checks that the class exists.
5. Constructs a new instance with props and state.
6. Stores it in memory and returns it.

The AJAX request runs in a separate process. The component class must be loaded there too. Create `components.php` in `basePath`:

```php
<?php
require_once __DIR__ . '/AtomicReact.php';
require_once __DIR__ . '/php-handlers.php';

class UserComponent extends AtomicComponent {
    // ...
}
```

`AtomicReact::init()` requires this file automatically when it exists.

## AJAX actions

`AtomicReact::handleAjaxRequest()` accepts JSON:

```json
{
    "id": "atomic_123",
    "action": "setState",
    "params": { "name": "Ada" },
    "csrf_token": "..."
}
```

Supported actions:

### getState

```json
{ "state": { "name": "Ada" } }
```

### setState

Merges params into state, syncs the session descriptor, and returns state plus rendered HTML.

### executeMethod

```json
{
    "id": "atomic_123",
    "action": "executeMethod",
    "params": {
        "method": "reload",
        "params": { "force": true }
    }
}
```

The method must exist in `getJSMethods()`. If the component has a PHP method named `handleReload`, it is called with the params and `$_REQUEST`. The response contains state, HTML, and the handler result.

## Client calls

```js
AtomicReact.sendToServer(componentId, action, params);
AtomicReact.sendBatchToServer(requests);
```

Both functions:

- read `window.AtomicReactConfig.handlerUrl` or `batchHandlerUrl`;
- read the CSRF token from a meta tag or hidden input;
- send JSON with `X-Requested-With` and `X-CSRF-Token`;
- reject on non-2xx responses.

Default URLs are `atomic_handler.php` and `batch_handler.php`.

## PHP handlers

`AtomicComponentWithHandlers` extends `AtomicComponent`. For every method in `getJSMethods()` that has a matching `handle<Method>` PHP method, it generates a JavaScript wrapper that:

1. Calls `sendToServer` with `executeMethod`.
2. Applies the returned state with `setState`.
3. Calls the original JavaScript method.

This lets a button run browser logic and a server round trip at the same time.

`AtomicPHPHandler` provides lower-level execution:

```php
AtomicPHPHandler::executeMethod($componentId, $method, $params, $context);
AtomicPHPHandler::executeBatch($batch, $batchLimit = 20, $timeLimit = 30);
```

Batch execution returns a per-request result and status. It enforces a request count limit and a wall-clock time limit.

## Batch endpoint

`batch_handler.php`:

- requires POST;
- requires a bearer token by default;
- reads `config/security.php`;
- limits batch size;
- runs `AtomicPHPHandler::executeBatch`.

Example request:

```json
{
    "batch": [
        { "id": "atomic_1", "action": "getState" },
        { "id": "atomic_2", "action": "setState", "params": { "count": 2 } }
    ]
}
```

Authentication uses `Authorization: Bearer <token>`.

## Auth module

`auth.php` provides:

```php
AtomicAuth::init(['usersFile' => __DIR__ . '/config/users.json']);
AtomicAuth::login($username, $password);
AtomicAuth::logout($token);
AtomicAuth::validateToken($token);
AtomicAuth::checkPermission($permission, $token);
AtomicAuth::protectHandler($handler, $permission);
AtomicAuth::hashPassword($password);
AtomicAuth::addUser($username, $password, $roles, $tokenTTL);
AtomicAuth::saveUsersToFile($path);
AtomicAuth::loadUsersFromFile($path);
AtomicAuth::createAuthHandler();
```

Passwords use `password_hash` with bcrypt cost 12 and `password_verify`.

Tokens are random 32-byte hex strings with an expiry, roles, IP, and user agent. They are stored in the session and returned to the client.

Create a user:

```bash
cd tools
php create-user.php --username=admin --password=secret --role=admin
```

The default output is `config/users.json`.

## CSRF

`AtomicReact::generateCsrfToken()`:

1. Starts a session if needed.
2. Creates a 32-byte random token once per session.
3. Returns the token.

`verifyCsrfToken($data)` checks `csrf_token` or the `X-CSRF-Token` header with `hash_equals`.

`toHTML()` emits the meta tag automatically. If you render markup manually, add:

```html
<meta name="csrf-token" content="<?= htmlspecialchars(AtomicReact::generateCsrfToken()) ?>">
```

`ATOMIC_DISABLE_CSRF` disables verification. Use it only in isolated tests.

## Configuration

`config.php` detects:

- base path from `__DIR__`;
- base URL from protocol, host, and script directory;
- debug flag;
- version.

The base URL is used by `renderClientLib`, `renderFullLib`, and `renderModules` to produce script tags.

`renderModules` accepts keys such as `store`, `router`, `i18n`, `styles`, `animations`, `forms`, and `hydration`. It always includes the core modules and `atomic.js` last.

## PHP examples

- `examples/php-handlers-example.php`
- `examples/secure-example.php`
- `examples/server-side-component.php`
- `examples/universal-component.php`
- `examples/secure-handler.php`

Run:

```bash
php -S localhost:8000
```

Open `http://localhost:8000/examples/`.

## PHP limits

- Session storage couples the backend to PHP sessions.
- Component classes must be available in every request process.
- `setState` trusts the requested params. Add validation in a real application.
- Error messages are simplified at the endpoint boundary, but handler errors can still reach logs.
- The auth module is not production hardened.
- There is no database layer, migration path, or multi-process cache.

## Next step

Read [SSR and hydration](07-ssr-and-hydration.md) to render the same components without a browser.
