# Examples

Each example is a small, runnable study case. Start the static server from the repository root:

```bash
npm run dev
```

For PHP examples:

```bash
php -S localhost:8000
```

Open `http://localhost:8000/examples/`.

## Static examples

| File | Topic |
|---|---|
| `simple-counter.html` | State, events, lifecycle, and `v-if` |
| `nested-components.html` | Parent and child components |
| `index.html` | Todo application with store, router, forms, and styles |

## PHP examples

| File | Topic |
|---|---|
| `php-handlers-example.php` | PHP component with server handlers |
| `server-side-component.php` | Server state and AJAX round trips |
| `universal-component.php` | Shared component definition |
| `secure-example.php` | CSRF and a login flow |
| `secure-handler.php` | Login endpoint for the secure example |

The PHP examples expect the server root to be the repository root.

## Module examples

| File | Topic |
|---|---|
| `i18n-example.js` | Translations, plurals, and formatters |

`i18n-example.js` is a module-level example. Load it from a page that also loads `js/i18n.js` and the core modules if you want to run it interactively.

## Suggested order

1. `simple-counter.html`
2. `nested-components.html`
3. `index.html`
4. `php-handlers-example.php`
5. `secure-example.php`

Read the matching lesson in [docs](../docs/README.md) before changing an example.
