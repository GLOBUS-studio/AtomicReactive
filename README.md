# AtomicReact

A compact, zero-build reactive UI framework for learning how modern frontend frameworks work under the hood.

AtomicReact is plain browser JavaScript plus an optional PHP backend. It has no bundler, no ESM entry point, no TypeScript, no `dist/` folder, and no runtime npm dependencies. You load a few classic scripts, define a component, and inspect every layer of the system in the browser.

The project is maintained by [GLOBUS.studio](https://globus.studio) and is published as teaching material, not as a production framework.

## Project status

**Educational project. Not production ready.**

AtomicReact is useful for:

- learning how Proxy-based reactivity works;
- learning how a virtual DOM diff is implemented;
- learning how templates, events, and lifecycle hooks fit together;
- learning how a small PHP backend can serve component state and HTML;
- practicing code reading, testing, and architecture tradeoffs.

AtomicReact is not a replacement for React, Vue, Svelte, or Angular. It does not aim for production hardening, accessibility coverage, browser support matrices, or a stable public API. The PHP authentication module is included for study and must not be deployed as is.

## What you can learn

- Dependency tracking with `Proxy`, `track`, `trigger`, and scheduler-driven effects.
- Explicit `computed` values and `watch` cleanup.
- A template compiler built on `new Function`, including its security and CSP tradeoffs.
- A keyed virtual DOM with attribute, event, SVG, and text reconciliation.
- Component state, lifecycle hooks, props, and registry management.
- A small store with mutations, actions, and subscriptions.
- A hash/history router with route parameters and guards.
- Server-side rendering and hydration without a browser DOM.
- PHP components, session persistence, AJAX handlers, batches, CSRF, and token auth.
- A test suite that reaches 100% JS line/function and 100% PHP line/method coverage.

## Requirements

- Node.js 20 or newer for the JavaScript tests and the development server.
- A modern browser with `Proxy`, `queueMicrotask`, and `fetch`.
- PHP 7.2 or newer for the optional backend.
- Composer only if you want to run the PHP test suite.

## Quick start

```bash
git clone https://github.com/GLOBUS-studio/AtomicReactive.git
cd AtomicReactive
npm install
npm run dev
```

`npm install` installs development tools only. The framework itself has no runtime npm packages. `npm run dev` starts `http-server` and opens the repository root. Open `examples/simple-counter.html` to see a component in action.

A minimal page looks like this:

```html
<div id="app"></div>

<script src="js/virtual-dom.js"></script>
<script src="js/reactive.js"></script>
<script src="js/component-lifecycle.js"></script>
<script src="js/client-renderer.js"></script>
<script src="js/atomic.js"></script>

<script>
AtomicReact.defineComponent({
    id: 'counter',
    template: `
        <div>
            <h2>{{ state.count }}</h2>
            <button @click="increment">+</button>
            <button @click="reset">Reset</button>
        </div>
    `,
    data: { count: 0 },
    methods: {
        increment() {
            this.state.count++;
        },
        reset() {
            this.state.count = 0;
        }
    }
});

AtomicReact.mount('counter', '#app');
</script>
```

Module scripts must load before `atomic.js`. `atomic.js` snapshots `AtomicVDom`, `AtomicRenderer`, `AtomicLifecycle`, `AtomicStore`, and `AtomicRouter` when it starts.

## Modules

| File | Global | Purpose |
|---|---|---|
| `js/reactive.js` | `AtomicReactive` | `reactive`, `ref`, `computed`, `watch`, `effectWrap` |
| `js/component-lifecycle.js` | `AtomicLifecycle` | Lifecycle hooks and render scheduling |
| `js/virtual-dom.js` | `AtomicVDom` | VNode parsing, DOM creation, keyed diff |
| `js/client-renderer.js` | `AtomicRenderer` | Template compilation and rendering |
| `js/atomic.js` | `AtomicReact` | Public API and event binding |
| `js/state-management.js` | `AtomicStore` | Store, mutations, actions, subscriptions |
| `js/router.js` | `AtomicRouter` | Hash and history router |
| `js/form-binding.js` | `AtomicForms` | Form binding and validation |
| `js/i18n.js` | `AtomicI18n` | Translations, plurals, formatting |
| `js/styles.js` | `AtomicStyles` | Scoped and global styles |
| `js/animations.js` | `AtomicAnimate` | Transition presets |
| `js/hydration.js` | `AtomicHydration` | State serialization and hydration |
| `js/server-side-rendering.js` | `AtomicSSR` | String rendering in Node.js |

## Templates

```html
<div>
    <p>{{ state.title }}</p>
    <input v-model="state.name">
    <ul>
        <li v-for="item in state.items" :key="item.id">{{ item.text }}</li>
    </ul>
    <p v-if="state.items.length === 0">No items yet</p>
    <button @click.prevent="save">Save</button>
</div>
```

Supported directives and contracts:

- `{{ expression }}` renders escaped text.
- `:attr="expression"` binds an attribute.
- `:class="{ active: state.active }"` binds classes.
- `@click="method"` calls `method(event)`.
- `@click="method(arg)"` calls `method(arg, event)`.
- `@click.prevent` and `@click.stop` are supported modifiers.
- `v-model="state.field"` supports text fields.
- `v-for="item in state.items"` supports arrays and objects.
- `v-if="expression"` hides an element with `display: none`; it does not remove the node.
- A component template must have exactly one root node.

See [docs/02-templates-and-events.md](docs/02-templates-and-events.md) for the full rules and edge cases.

## Documentation

Start with the course index: [docs/README.md](docs/README.md).

- [Getting started](docs/getting-started.md)
- [Architecture](docs/architecture.md)
- [Reactivity](docs/01-reactivity.md)
- [Templates and events](docs/02-templates-and-events.md)
- [Components and lifecycle](docs/03-components-and-lifecycle.md)
- [State and routing](docs/04-state-and-routing.md)
- [Virtual DOM](docs/05-virtual-dom.md)
- [PHP backend](docs/06-php-backend.md)
- [SSR and hydration](docs/07-ssr-and-hydration.md)
- [Security notes](docs/08-security.md)
- [Exercises](docs/09-exercises.md)
- [API reference](docs/api-reference.md)

## Examples

- `examples/simple-counter.html`: counter with state, events, and `v-if`.
- `examples/nested-components.html`: parent and child components.
- `examples/index.html`: todo application with store, router, forms, and styles.
- `examples/i18n-example.js`: translations, plurals, and formatters.
- `examples/php-handlers-example.php`: PHP component with server handlers.
- `examples/secure-example.php`: CSRF and authentication flow.
- `examples/server-side-component.php`: PHP state and AJAX round trips.

Run static examples with `npm run dev`. Run PHP examples with:

```bash
php -S localhost:8000
```

Then open `http://localhost:8000/examples/`.

## PHP backend

```php
<?php
require_once 'AtomicReact.php';

class UserComponent extends AtomicComponent {
    public function render() {
        return '<div class="user">' . htmlspecialchars($this->state['name']) . '</div>';
    }

    public function getJSMethods() {
        return [
            'reload' => 'function() { AtomicReact.sendToServer("' . $this->id . '", "getState", {}); }'
        ];
    }
}

$component = AtomicReact::registerComponent(
    new UserComponent([], ['name' => 'Ivan'])
);

echo AtomicReact::renderClientLib();
echo $component->toHTML();
```

`AtomicReact::registerComponent()` stores a component descriptor in the PHP session. AJAX requests run in a separate process, so the component class must also be available from the endpoint. Create `components.php` in the project root and require it from both your page and the AJAX handler. `AtomicReact::init()` loads that file automatically when it exists in `basePath`.

Endpoints:

- `atomic_handler.php`: single AJAX requests.
- `batch_handler.php`: batched requests, authentication required by default.
- `auth.php`: login, token validation, roles, brute-force protection.
- `php-handlers.php`: `AtomicPHPHandler` and `AtomicComponentWithHandlers`.

CSRF is enabled by default. Use `AtomicReact::generateCsrfToken()`. `toHTML()` emits a CSRF meta tag automatically. Send the token as `csrf_token` or `X-CSRF-Token`.

Create a user for `batch_handler.php`:

```bash
cd tools
php create-user.php --username=admin --password=secret --role=admin
```

Read [docs/06-php-backend.md](docs/06-php-backend.md) and [docs/08-security.md](docs/08-security.md) before using the backend outside a classroom.

## SSR and hydration

```js
const AtomicSSR = require('./js/server-side-rendering.js');

const { html, state } = AtomicSSR.renderToString({
    template: '<div>{{ state.title }}</div>',
    state: { title: 'Hello' }
});
```

`renderToString(component, { hydrate: false })` skips the state script. Hydration reuses server markup and attaches events:

```js
AtomicHydration.hydrateAll();
```

Read [docs/07-ssr-and-hydration.md](docs/07-ssr-and-hydration.md) for the full flow.

## Tests

```bash
npm install
npm test

composer install
npm run test:php
```

JavaScript tests use the Node test runner and jsdom. PHP tests use PHPUnit and Xdebug.

Current verified results:

- 98 JavaScript tests, 100% line coverage, 100% function coverage.
- 46 PHP tests, 100% line coverage, 100% method coverage.
- Branch coverage is reported but not enforced.

There is no CI pipeline by design. Run the commands locally before opening a pull request.

## Repository layout

```text
js/                         Browser modules
AtomicReact.php             PHP component base and facade
auth.php                    Session auth, tokens, roles
php-handlers.php            PHP method and batch execution
atomic_handler.php          Single AJAX endpoint
batch_handler.php           Batch AJAX endpoint
config.php                  Runtime paths and URL detection
examples/                   Runnable examples
tests/js/                   Node test runner and jsdom tests
tests/php/                  PHPUnit tests
docs/                       Course notes and API reference
tools/                      User creation helper
```

## Design decisions and tradeoffs

- **Classic scripts, no build step.** The load order is explicit and fragile. This is intentional for teaching but not ideal for large applications.
- **Template compilation with `new Function`.** It makes the compiler small and readable. It also requires `unsafe-eval` and cannot be used with a strict CSP.
- **`v-if` hides instead of removing.** It keeps the first implementation small. The tradeoff is that hidden nodes remain in the DOM and keep their state.
- **One root node.** A single root simplifies diffing and mounting. Fragments are not supported.
- **Explicit `computed`.** There is no automatic detection of computed properties from method usage.
- **Session-based PHP component registry.** It is easy to demonstrate but couples server rendering to PHP sessions.

## Security notes

This repository contains security examples, not a security guarantee.

- Templates compile through `new Function`; strict CSP deployments need a different renderer.
- `v-if` leaves hidden nodes in the DOM.
- `v-model` does not cover checkbox and radio inputs; use `:checked` and events.
- PHP auth tokens are stored in the session and compared as strings.
- Brute-force counters are session-scoped and can be reset by clearing cookies.
- The login flow can leak whether a username exists through response timing.
- Do not expose `batch_handler.php` or `atomic_handler.php` on the public internet without an independent security review.

See [SECURITY.md](SECURITY.md) for reporting and scope.

## Contributing

Contributions are welcome if they improve the teaching value of the project. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

MIT. See [LICENSE](LICENSE).

Maintained by [GLOBUS.studio](https://globus.studio).
