# SSR and hydration

Server-side rendering produces HTML in Node.js. Hydration attaches component behaviour to that HTML in the browser.

The implementation is a teaching example. It covers the main flow but not the edge cases of a production renderer.

## Render to string

```js
const AtomicSSR = require('./js/server-side-rendering.js');

const result = AtomicSSR.renderToString({
    template: '<div>{{ state.title }}</div>',
    state: { title: 'Hello' }
});

console.log(result.html);
console.log(result.state);
```

`renderToString` requires a component-like object with a string `template`.

It uses `AtomicRenderer.renderTemplate` with a context built from:

- props at the top level;
- `state`;
- `props`;
- `methods`;
- `computed`.

The template compiler is the same one used in the browser. That is why SSR does not need jsdom.

## Loading the renderer

`getRenderer` resolves the renderer in this order:

1. An existing `AtomicRenderer` global.
2. A custom loader passed as `options.loadRenderer`.
3. `require('./client-renderer.js')`.

If loading fails, it throws `AtomicRenderer is not loaded`.

`client-renderer.js` exports itself through CommonJS at the bottom:

```js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AtomicRenderer;
}
```

It still needs a JavaScript engine that supports `new Function`. It does not need a DOM for string rendering.

## State script

By default, `renderToString` appends a state script:

```html
<script type="application/json" data-atomic-state>{"title":"Hello"}</script>
```

Serialization escapes `<`, `>`, and `&` so the JSON cannot close the script element.

Disable it when the client does not hydrate:

```js
const { html } = AtomicSSR.renderToString(component, { hydrate: false });
```

## Hydration

```js
const component = AtomicHydration.hydrateComponent('atomic_123');
const components = AtomicHydration.hydrateAll();
```

`hydrateComponent(id)`:

1. Returns `null` if the id was already hydrated.
2. Finds the element by id.
3. Reads and removes the state script.
4. Uses the element's inner HTML as the template unless a template is supplied.
5. Calls `AtomicReact.createComponent`.
6. Reuses the existing element.
7. Builds a VNode from the existing DOM.
8. Binds events.
9. Runs the `mounted` hook.

`hydrateAll()` finds every `[data-atomic-component]` element and hydrates each one.

## Full flow

```text
Node.js
    AtomicSSR.renderToString(component)
        template compiler
        HTML string
        state script
    response

Browser
    parsed HTML
    AtomicHydration.hydrateComponent(id)
        read state
        reuse DOM
        create component
        build VNode
        bind events
        mounted
```

## Why state is serialized separately

The server can render HTML without exposing the data used to build it. Hydration needs that data to restore component state. A JSON script is a simple bridge.

Risks:

- state is visible to the client;
- state must be JSON-serializable;
- a large state tree increases page size;
- sensitive values must never be serialized.

## Limitations

- The renderer does not stream. It returns a complete string.
- There is no async data loading during render.
- There is no partial hydration or islands architecture.
- The client must load the same template logic to bind events.
- Hydration does not verify markup equality against a fresh render.
- `new Function` means the server must allow dynamic code generation.
- The state script is removed after hydration, so a second hydration attempt has no state.
- The module is CommonJS only for SSR. Browser usage still relies on globals.

## Express middleware

```js
const AtomicSSR = require('./js/server-side-rendering.js');
const app = require('express')();

app.use(AtomicSSR.expressMiddleware());

app.get('/', (req, res) => {
    res.renderAtomic({
        template: '<div>{{ state.title }}</div>',
        state: { title: 'Hello' }
    });
});
```

`expressMiddleware` adds `res.renderAtomic`. If `options.document` contains `<!--atomic-->`, the rendered HTML is inserted at that marker. Otherwise the HTML is sent directly.

The middleware is a convenience wrapper, not a framework integration.

## Hydration pitfalls

- The server and client template must match.
- Event attributes must survive the server render.
- State must be JSON-safe.
- Do not hydrate the same id twice.
- Do not rely on `v-if` to remove hidden server markup. It only hides it.
- Keep the component id stable between server and client.

## Next step

Read [Security notes](08-security.md) before using SSR or the PHP endpoints with real data.
