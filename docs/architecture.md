# Architecture

AtomicReact is a set of independent browser modules with a small facade. There is no build step, no module graph resolver, and no hidden runtime. What you load is what runs.

## Runtime layers

```text
+-----------------------------------------------------+
| AtomicReact facade                                  |
| component registry, mount, events, AJAX, plugins    |
+-----------------------------------------------------+
| AtomicRenderer         AtomicLifecycle              |
| template compiler      hooks and render scheduling  |
+-----------------------------------------------------+
| AtomicVDom                                          |
| VNode creation and DOM reconciliation               |
+-----------------------------------------------------+
| AtomicReactive                                      |
| Proxy state, effects, computed, watch               |
+-----------------------------------------------------+
| Browser APIs                                        |
| DOM, fetch, queueMicrotask, Proxy                   |
+-----------------------------------------------------+
```

Optional modules sit beside the core:

```text
AtomicStore     state container and subscriptions
AtomicRouter    hash and history routing
AtomicForms     form binding and validation
AtomicI18n      translations and formatting
AtomicStyles    scoped styles
AtomicAnimate   transitions
AtomicHydration SSR state and markup reuse
AtomicSSR       string rendering in Node.js
```

## Load model

Every module is a classic script that assigns a top-level `const`:

```js
const AtomicReactive = (function() {
    // module body
    return { reactive, ref, computed, watch, effectWrap };
})();
```

Top-level `const` in a classic script creates a global lexical binding. It is visible to later scripts but is not a property of `window`. This is why `AtomicReact` can see `AtomicReactive` while `window.AtomicReactive` is undefined.

`atomic.js` snapshots modules at startup:

```js
VDom: typeof AtomicVDom !== 'undefined' ? AtomicVDom : null,
Router: typeof AtomicRouter !== 'undefined' ? AtomicRouter : null,
Store: typeof AtomicStore !== 'undefined' ? AtomicStore : null,
Lifecycle: typeof AtomicLifecycle !== 'undefined' ? AtomicLifecycle : null,
Renderer: typeof AtomicRenderer !== 'undefined' ? AtomicRenderer : null
```

Consequences:

- Load order matters.
- Late module injection is not supported by the facade.
- Tests load scripts into a `vm` context in the expected order.
- The system works without a bundler, but it gives up static analysis and tree shaking.

## Data flow

A state change follows this path:

```text
component.state.count++
    Proxy set trap
        trigger(raw, 'count', 'set')
            effect scheduler
                queueMicrotask
                    phase: beforeUpdate
                    component.render()
                        AtomicRenderer.renderTemplate()
                            template function returns HTML
                        AtomicVDom.createVNode(html)
                        AtomicVDom.updateDOM(oldVNode, newVNode)
                    phase: updated
```

The scheduler coalesces multiple changes in the same microtask. `setState` also schedules a render, so direct property changes and `setState` share the same path.

## Component model

`Component` stores:

- `id`, `template`, `state`, `props`, `methods`
- `computedFactories` and computed getters
- `element`, `_vNode`
- lifecycle hooks
- render flags and unsubscribe functions

`defineComponent(options)` creates a component and registers it in the module-level `components` map. `mount` moves or creates the host element and performs the first render.

The host element is wrapped in a `div` with `data-atomic-component` and the component id. That wrapper is the unit of mounting, style scoping, and hydration.

## Template pipeline

`AtomicRenderer` turns a template string into a JavaScript function:

1. `replaceFor` expands `v-for` using recursive `renderTemplate` calls.
2. `{{ expression }}` becomes an escaped interpolation.
3. `v-if` becomes an inline `style` expression with `data-atomic-if`.
4. `:class` becomes a class expression.
5. Bound attributes become escaped attribute expressions.
6. `v-model` becomes an input event plus an update handler.
7. `@event` becomes `data-atomic-*` attributes.
8. The whole template becomes a tagged template literal inside `new Function`.

The compiled function is cached by template string and scope keys.

## Event pipeline

`bindEvents(id)` walks the component host and all descendants. It looks for two forms:

- `data-atomic-event` attributes produced by the compiler;
- literal `@event` attributes present in server-rendered or hand-written markup.

Each event handler is stored on the element as `_atomicEvents[eventType]`. Rebinding removes the previous handler for that event type, which prevents duplicate listeners after a DOM patch.

Event argument rules:

```html
<button @click="save">Save</button>
<!-- calls save(event) -->

<button @click="save(item)">Save</button>
<!-- calls save(item, event) -->
```

Argument expressions compile to `new Function('state', 'props', 'methods', '$event', ...)`.

## Virtual DOM pipeline

```text
HTML string
    createVNode
        template element
        domToVNode
            { type, props, children, key, dom }
    createDOMElement or updateDOM
        create, replace, patch attributes, reconcile children
    bindEvents
```

The diff is keyed when children have a `key` attribute and positional when they do not. Text nodes are compared by value. Element identity requires the same tag name and the same key.

## PHP request flow

```text
Browser
    AtomicReact.sendToServer(id, action, params)
        POST atomic_handler.php
            AtomicReact::handleAjaxRequest()
                verifyCsrfToken()
                getComponent(id) from session
                action: getState | setState | executeMethod
                syncComponent()
            JSON response
    component.setState(response.state)
```

`registerComponent` writes a descriptor to `$_SESSION['atomic_components']`. The descriptor stores the class name, props, and state. On a later request, `getComponent` reconstructs the object from the class name.

This is why `components.php` must be available in both the page process and the AJAX process. The class must exist before the session descriptor is restored.

## Why the architecture looks like this

The project optimises for:

- reading the whole implementation in a few hours;
- running examples without a toolchain;
- showing every layer explicitly;
- keeping tests fast and deterministic;
- making framework concepts visible.

It deoptimises for:

- large application structure;
- strict CSP;
- tree shaking;
- type safety;
- module isolation;
- production security.

Those tradeoffs are part of the lesson. A student should be able to name them after reading the code.

## Where to look next

- Reactivity internals: [01-reactivity.md](01-reactivity.md)
- Template compiler: [02-templates-and-events.md](02-templates-and-events.md)
- Component model: [03-components-and-lifecycle.md](03-components-and-lifecycle.md)
- Virtual DOM: [05-virtual-dom.md](05-virtual-dom.md)
- PHP flow: [06-php-backend.md](06-php-backend.md)
