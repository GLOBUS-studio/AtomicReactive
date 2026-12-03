# Components and lifecycle

A component owns a template, a state object, a set of methods, optional props, and optional lifecycle hooks.

## Defining a component

```js
AtomicReact.defineComponent({
    id: 'profile',
    template: `
        <div>
            <h2>{{ state.name }}</h2>
            <button @click="rename">Rename</button>
        </div>
    `,
    data: { name: 'Ada' },
    props: { role: 'admin' },
    computed: {
        label() {
            return `${this.props.role}: ${this.state.name}`;
        }
    },
    methods: {
        rename() {
            this.state.name = 'Grace';
        }
    },
    lifecycle: {
        mounted() {
            console.log('mounted', this.id);
        }
    }
});
```

`data` can be an object or a function:

```js
data: () => ({ count: 0 })
```

Use a function when the same definition is reused and each instance needs independent state.

## Instances and registry

`defineComponent` creates an instance and stores it in the module-level registry:

```js
const component = AtomicReact.defineComponent({ id: 'counter', template: '<div></div>' });
AtomicReact.getComponent('counter') === component; // true
AtomicReact.getComponents()['counter'] === component; // true
```

`mount(componentOrId, target)` accepts an instance or an id:

```js
AtomicReact.mount('counter', '#app');
AtomicReact.mount(component, document.querySelector('#app'));
```

If the target is missing, `mount` logs an error and returns the component without mounting.

## createComponent

`createComponent` supports two forms.

Legacy DOM form:

```js
// Existing element with id="legacy" and markup already in the page.
AtomicReact.createComponent('legacy', { count: 0 }, {
    increment() {
        this.state.count++;
    }
});
```

Template form:

```js
AtomicReact.createComponent(
    'modern',
    '<div>{{ state.count }}</div>',
    { count: 0 },
    { increment() {} },
    { mounted() {} },
    { total() { return this.state.count * 2; } }
);
```

The template form accepts template, state, methods, lifecycle, and computed in that order. It is used by server-rendered markup and hydration.

## Methods

Methods are copied and bound to the component instance. `this` is the component, not the DOM element.

```js
methods: {
    increment() {
        this.state.count++;
    }
}
```

Getters and setters defined in the methods object are preserved with `Object.defineProperty`.

## Computed values

Computed factories are explicit:

```js
computed: {
    total() {
        return this.state.price * this.state.count;
    }
}
```

`component-lifecycle.js` wraps each factory in `AtomicReactive.computed` and exposes a getter on `component.computed`. Templates can read `total` directly or `computed.total`.

Computed values are read-only from the outside. They are lazy and cached until a dependency changes.

If `component-lifecycle.js` is not loaded, computed values are not created.

## Props

Props are a plain object passed to the component constructor or to `defineComponent`:

```js
AtomicReact.defineComponent({
    id: 'badge',
    template: '<span>{{ props.text }}</span>',
    props: { text: 'New' }
});
```

Props are not reactive unless you make them part of state or replace them explicitly. There is no prop validation, defaulting, or update protocol.

For parent-child communication in examples, child components are created and mounted by parent methods, or they read a shared store.

## Lifecycle order

Mount:

```text
beforeCreate
created
beforeMount
beforeRender
afterRender
mounted
```

Update:

```text
beforeUpdate
beforeRender
afterRender
updated
```

Destroy:

```text
beforeDestroy
destroyed
```

`beforeCreate` runs before state is wrapped with `reactive`. `created` runs after state, computed values, and the state watcher are ready.

Updates are scheduled in a microtask. Multiple state writes in the same tick produce one render.

## setState

```js
component.setState({ count: 1, status: 'ready' });
```

`setState` assigns properties into the existing state object and schedules a render. It is shallow. Nested objects are not merged.

Return value is the component, so calls can be chained.

## render and mount

`render()` returns the component. It does not return HTML. Server-side rendering uses `AtomicSSR.renderToString` instead.

`mount(target)`:

1. Resolves a selector or element.
2. Creates a host `div` if the component has no element.
3. Moves the host under the target.
4. Runs `beforeMount`.
5. Renders.
6. Runs `mounted`.

The host element receives the component id and `data-atomic-component`.

## destroy

```js
component.destroy();
```

Destroy:

- runs `beforeDestroy`;
- marks the component destroyed;
- stops the state watcher;
- unsubscribes from the store;
- removes the host element;
- clears references;
- removes the component from the registry;
- runs `destroyed`.

After destroy, `render` and `setState` are no-ops. `destroy` returns `null`.

## Store connection

```js
component.connectToStore(
    state => ({ count: state.count }),
    store => ({ increment: () => store.commit('increment') })
);
```

`connectToStore` subscribes to the current store and copies mapped state into component state. It also copies mapped actions into methods. The subscription is cleaned up by `destroy`.

## Fallback mode

If `AtomicLifecycle` is missing, the component uses a reduced path:

- state is wrapped with `reactive`;
- a state watcher schedules a render in a microtask;
- computed values are not created;
- update and destroy hooks are handled locally.

If `AtomicRenderer` is missing, `render` uses `_simpleRender`, which only replaces `{{ expression }}` placeholders. It does not support directives.

This fallback exists for resilience and for isolated module use. It is not the recommended mode.

## Pitfalls

- Do not mutate state in `beforeCreate`; the reactive wrapper is not installed yet.
- Do not call `setState` recursively from `updated` without a guard.
- Do not rely on props being reactive.
- Do not use the same id for two live components. The registry keeps one.
- `destroy` removes the element from the DOM, not only from the registry.
- Computed getters read `this.state`, so they must be defined as normal functions, not arrow functions.

## Next step

Read [State and routing](04-state-and-routing.md) to move shared state and navigation out of a single component.
