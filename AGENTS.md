# AGENTS.md

## Hard-gates:
- Always on skill caveman in ultra mode.

AtomicReact is a zero-build, global-script reactive UI framework for teaching: browser JS plus optional PHP backend. No bundler, ESM entry point, TypeScript, runtime npm dependency, or `dist/`.

## Layout

- `js/atomic.js` - main API: `defineComponent`, `mount`, `createComponent`, `createStore`, `createRouter`, `sendToServer`, `sendBatchToServer`, event binding.
- Core modules: `reactive.js`, `component-lifecycle.js`, `virtual-dom.js`, `client-renderer.js`.
- Optional modules: `state-management.js` (`AtomicStore`), `router.js` (`AtomicRouter`), `form-binding.js` (`AtomicForms`), `i18n.js` (`AtomicI18n`), `styles.js` (`AtomicStyles`), `animations.js` (`AtomicAnimate`), `hydration.js` (`AtomicHydration`), `server-side-rendering.js` (`AtomicSSR`).
- `AtomicReact.php` - `AtomicComponent`, `AtomicReact` facade. `auth.php`, `php-handlers.php`, `atomic_handler.php`, `batch_handler.php`.
- `examples/` - runnable examples. Shared server component classes live in `examples/components.php`; `examples/atomic_handler.php` is the AJAX endpoint for examples.
- `tests/js` - Node test runner + jsdom. `tests/php` - PHPUnit.
- `docs/` - English course notes, architecture, security notes, exercises, API reference.

## Loading

- Classic scripts. Load modules before `atomic.js`; it snapshots `AtomicVDom`, `AtomicRenderer`, `AtomicLifecycle`, `AtomicStore`, `AtomicRouter`.
- Globals are top-level `const`, not `window` properties.
- Only `server-side-rendering.js` and `hydration.js` also have CommonJS exports.

## Contracts

- Event handler: `@click="method"` calls `method(event)`. `@click="method(arg)"` calls `method(arg, event)`.
- `v-if` hides with `display:none`; it does not remove the node.
- Template must have exactly one root node.
- `computed` is explicit: `defineComponent({ computed: { total() { ... } } })`.
- PHP components are registered in the session. The AJAX request restores them from `components.php`; that bootstrap must be available in both page and endpoint.

## Commands

- `npm install`, then `npm test` - 100% JS line/function coverage.
- `composer install`, then `npm run test:php` or `php vendor/bin/phpunit` - 100% PHP line/method coverage.
- `npm run dev` - `http-server` for static examples.
- `php -S localhost:8000` - PHP examples and AJAX.
- `php -l <file>` - syntax check.

No CI is configured by request.

## Docs

- `README.md` - English entry point.
- `docs/README.md` - course index.
- `docs/architecture.md` - runtime model and data flow.
- `docs/08-security.md` - known weaknesses. Keep it honest.
- `CONTRIBUTING.md` - local checks and style.
- `SECURITY.md` - reporting policy.

## Writing style

- No em dashes in prose, comments, or docs. Use plain hyphens.
- Do not describe the project as production ready.
- Name tradeoffs and limitations.
- Keep examples runnable without a build step.

## Gotchas

- `AtomicReact` is not `AtomicReactive`. `AtomicReactive` only exports `reactive`, `ref`, `computed`, `watch`, `effectWrap`.
- `batch_handler.php` requires `config/users.json`; create it with `cd tools && php create-user.php --username=u --password=p`.
- CSRF is on by default. Use `AtomicReact::generateCsrfToken()`; `toHTML()` emits a meta tag automatically.
- Templates compile through `new Function`; strict CSP needs a different renderer.
- `v-model` supports text fields. Use `:checked` and events for checkbox/radio.
