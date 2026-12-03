# AtomicReact course notes

These notes turn the repository into a guided study path. The goal is not to memorise an API. The goal is to understand how a small reactive UI framework is assembled and where its tradeoffs sit.

## Who this is for

- Developers who know JavaScript, the DOM, and basic HTTP.
- Developers who have used React, Vue, or Svelte and want to see the machinery below the API.
- Teachers who need a small codebase for a framework internals course.
- Teams that want a guided code-reading exercise.

This material is not an introduction to programming. It assumes functions, objects, arrays, closures, promises, the DOM, and browser events.

## Learning outcomes

After the full path, a student should be able to:

1. Explain dependency tracking with `Proxy`, `track`, `trigger`, and effect scheduling.
2. Trace a state change from `state.count++` to a DOM update.
3. Read and extend the template compiler.
4. Explain keyed and unkeyed virtual DOM reconciliation.
5. Describe component lifecycle order and render scheduling.
6. Build a small store and router on top of the core.
7. Explain SSR, state serialization, and hydration.
8. Trace an AJAX request through the PHP endpoint and back.
9. Identify the security weaknesses of the educational code.
10. Propose and implement a focused improvement with tests.

## Suggested path

| Step | Reading | Code | Time |
|---|---|---|---|
| 1 | [Getting started](getting-started.md) | Run an example | 30 min |
| 2 | [Architecture](architecture.md) | Read the file map | 45 min |
| 3 | [Reactivity](01-reactivity.md) | `js/reactive.js` | 90 min |
| 4 | [Templates and events](02-templates-and-events.md) | `js/client-renderer.js` | 90 min |
| 5 | [Components and lifecycle](03-components-and-lifecycle.md) | `js/atomic.js` | 60 min |
| 6 | [Virtual DOM](05-virtual-dom.md) | `js/virtual-dom.js` | 90 min |
| 7 | [State and routing](04-state-and-routing.md) | `state-management.js`, `router.js` | 60 min |
| 8 | [PHP backend](06-php-backend.md) | `AtomicReact.php` | 90 min |
| 9 | [SSR and hydration](07-ssr-and-hydration.md) | `server-side-rendering.js` | 45 min |
| 10 | [Security notes](08-security.md) | `auth.php` | 60 min |
| 11 | [Exercises](09-exercises.md) | Your own branch | 4 to 8 hours |

A short course can use steps 1 to 6. A full course should include the exercises and a code review of one student change.

## How to study the code

Use the tests as executable notes. Each test file states a contract that the implementation must satisfy.

```bash
npm test
npm run test:php
```

Recommended loop:

1. Read the test name.
2. Predict the behaviour.
3. Run only that test file.
4. Read the implementation.
5. Change one line and observe the failure.
6. Restore the line and explain why it mattered.

## Conventions used in these notes

- `state` means the reactive object stored on a component.
- `component` means an instance created by `defineComponent` or `createComponent`.
- `render` means the full path from template evaluation to DOM patch.
- `server` means the optional PHP side.
- Code snippets are intentionally small and omit unrelated modules.

## What this project is not

AtomicReact is a teaching framework. It is not hardened for production, not audited, and not committed to API stability. The PHP auth module is a demonstration. Use the notes to learn, then choose a production framework for real products.

## Repository map

```text
js/reactive.js              Proxy reactivity and effects
js/component-lifecycle.js   Hooks and render scheduling
js/virtual-dom.js           VNode and DOM diff
js/client-renderer.js       Template compiler
js/atomic.js                Component model and public API
js/state-management.js      Store
js/router.js                Router
js/form-binding.js          Form helpers
js/i18n.js                  Translation helpers
js/styles.js                Style helpers
js/animations.js            Transition helpers
js/hydration.js             State and markup hydration
js/server-side-rendering.js String rendering in Node.js
AtomicReact.php             PHP components and facade
auth.php                    Educational auth module
php-handlers.php            PHP handlers and batches
tests/js/                   JavaScript contracts
tests/php/                  PHP contracts
docs/                       This course
```
