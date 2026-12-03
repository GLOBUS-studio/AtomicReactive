# Getting started

This guide gets the repository running and explains what to open first.

## Requirements

- Node.js 20 or newer.
- A modern browser.
- PHP 7.2 or newer for the optional backend.
- Composer for PHP tests only.

Check versions:

```bash
node --version
npm --version
php --version
```

## Install development tools

```bash
git clone https://github.com/GLOBUS-studio/AtomicReactive.git
cd AtomicReactive
npm install
```

`npm install` installs jsdom and http-server. The framework has no runtime npm dependencies.

## Run the static examples

```bash
npm run dev
```

This starts `http-server` on a free port and opens the repository root. Open one of these pages:

- `examples/simple-counter.html`
- `examples/nested-components.html`
- `examples/index.html`

If the browser opens the directory listing, navigate to `examples/simple-counter.html` manually.

## Run the PHP examples

Start a PHP server from the repository root:

```bash
php -S localhost:8000
```

Open `http://localhost:8000/examples/`.

The PHP examples expect the AJAX endpoints from the repository root. Keep the server root at the repository root, not inside `examples/`.

## Create a first component

```html
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>AtomicReact counter</title>
</head>
<body>
    <div id="app"></div>

    <script src="../js/virtual-dom.js"></script>
    <script src="../js/reactive.js"></script>
    <script src="../js/component-lifecycle.js"></script>
    <script src="../js/client-renderer.js"></script>
    <script src="../js/atomic.js"></script>

    <script>
    AtomicReact.defineComponent({
        id: 'counter',
        template: `
            <div>
                <h1>{{ state.count }}</h1>
                <button @click="increment">Add</button>
            </div>
        `,
        data: { count: 0 },
        methods: {
            increment() {
                this.state.count++;
            }
        }
    });

    AtomicReact.mount('counter', '#app');
    </script>
</body>
</html>
```

Save the file in `examples/` and reload the page. Clicking the button updates the heading through the reactive state and the virtual DOM.

## Load order

Load modules before `atomic.js`:

1. `virtual-dom.js`
2. `reactive.js`
3. `component-lifecycle.js`
4. `client-renderer.js`
5. Optional modules
6. `atomic.js`

`atomic.js` reads the module globals once at startup. Loading a module after `atomic.js` does not register it with the public API.

## Run the tests

```bash
npm test
```

Expected result: 98 passing JavaScript tests and 100% line and function coverage for `js/`.

```bash
composer install
npm run test:php
```

Expected result: 46 passing PHP tests and 100% line and method coverage for the PHP source files.

## First code-reading route

1. `tests/js/reactive.test.js`
2. `js/reactive.js`
3. `tests/js/atomic.test.js`
4. `js/atomic.js`
5. `tests/js/client-renderer.test.js`
6. `js/client-renderer.js`
7. `tests/js/virtual-dom.test.js`
8. `js/virtual-dom.js`

Read a test, run it, then read the code that makes it pass. This is faster than reading the whole repository in file order.

## Common problems

### `AtomicReact is not defined`

A script failed to load or the load order is wrong. Check the browser console and network tab. Modules must appear before `atomic.js`.

### `Template must have exactly one root node`

The template has two sibling roots or only whitespace. Wrap the markup in one element.

### State changes do not update the DOM

Check that `AtomicLifecycle` and `AtomicRenderer` are loaded. Without them, `AtomicReact` uses a reduced fallback path.

### `computed` values are empty

`computed` requires `component-lifecycle.js`. It is not implemented in the fallback path.

### PHP endpoint returns `Invalid CSRF token`

Render the client library and component through `toHTML()`, or add a CSRF meta tag manually. Send `csrf_token` or `X-CSRF-Token`.

### `batch_handler.php` returns `Unauthorized access`

Create `config/users.json` and pass a valid bearer token. See [PHP backend](06-php-backend.md).

## Next step

Read [Architecture](architecture.md), then start the reactivity module.
