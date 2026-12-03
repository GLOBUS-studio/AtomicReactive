# State and routing

`AtomicStore` and `AtomicRouter` are optional modules. They are not part of the core component model and must be loaded before `atomic.js`.

## Store

```js
const store = AtomicReact.createStore({
    state: {
        count: 0,
        history: []
    },
    mutations: {
        increment(state) {
            state.count++;
            state.history.push('increment');
        }
    },
    actions: {
        async incrementLater({ commit }) {
            await new Promise(resolve => setTimeout(resolve, 100));
            commit('increment');
        }
    }
});
```

`createStore` returns a store and also registers it as the current store in `AtomicReact`.

### State cloning

The initial state is cloned:

```js
let state = clone(options.state || {});
```

`clone` uses `structuredClone` when available and falls back to JSON. This means:

- functions are not preserved by the JSON fallback;
- class instances lose their prototype;
- `Map`, `Set`, and `Date` survive `structuredClone` but not the JSON fallback;
- the store state is not the same object you passed in.

`replaceState(nextState)` clones again and notifies subscribers.

### Mutations

```js
store.commit('increment');
store.commit('add', { text: 'Write docs' });
```

`commit`:

1. Looks up the mutation by name.
2. Throws `Unknown mutation` if missing.
3. Calls `mutation(state, payload)`.
4. Notifies every subscriber with the state.

Mutations are synchronous. Keep them small and predictable.

### Actions

```js
await store.dispatch('incrementLater');
```

`dispatch`:

1. Looks up the action by name.
2. Returns a rejected promise for an unknown action.
3. Calls `action({ state, commit, dispatch }, payload)`.
4. Wraps the result in `Promise.resolve`.

Actions can be async and can commit multiple mutations.

### Subscriptions

```js
const unsubscribe = store.subscribe(state => {
    console.log(state.count);
});

unsubscribe();
```

Subscribers receive the full state after each commit or replacement. They are called synchronously.

### Connecting a component

```js
component.connectToStore(
    state => ({ count: state.count }),
    store => ({
        increment() {
            store.commit('increment');
        }
    })
);
```

`connectToStore` copies mapped state into component state and mapped actions into component methods. It subscribes to updates and stores the unsubscribe function on the component.

The connection is shallow. If a mapped state value is an object, it is assigned by reference.

## Router

```js
const router = AtomicReact.createRouter({
    mode: 'hash',
    routes: [
        { path: '/', component: 'home' },
        { path: '/users/:id', component: 'user-page' },
        { path: '/old', redirect: '/new' },
        { path: '*', component: 'not-found' }
    ]
});

router.start('#app');
router.navigate('/users/1');
```

A route can contain:

- `component` as a component id;
- `component` as a component instance;
- `component` as a function that receives the matched route;
- `redirect` as another path.

The wildcard path `*` compiles to a regular expression that matches everything. Place it last.

### Modes

Hash mode:

```text
http://localhost/#/users/1
```

History mode:

```text
http://localhost/users/1
```

History mode uses `pushState`, `replaceState`, and `popstate`. The server must return the application page for unknown paths.

### Route matching

Path parameters use `:name`:

```js
{ path: '/users/:id', component: 'user-page' }
```

A match produces:

```js
{
    path: '/users/1',
    route: { path: '/users/:id', component: 'user-page' },
    params: { id: '1' },
    query: {},
    fullPath: '/users/1'
}
```

Query strings are parsed with `URLSearchParams`. In hash mode, the query is read from the hash. In history mode, it is read from `window.location.search`.

### Guards

```js
const router = AtomicReact.createRouter({
    routes: [...],
    beforeEach(matched, previous, next) {
        if (matched.path === '/admin' && !isAdmin()) {
            router.replace('/login');
            return;
        }
        next();
    },
    afterEach(matched, previous) {
        console.log('navigated', matched.path);
    }
});
```

`beforeEach` receives a `next` callback. The route is not activated until `next()` runs. There is no promise-based guard API.

### Subscriptions

```js
const unsubscribe = router.subscribe((matched, previous) => {
    console.log(previous && previous.path, matched.path);
});
```

`start` attaches browser listeners and resolves the current path. `stop` removes the listeners.

### Navigation

```js
router.push('/users/2');
router.navigate('/users/2'); // alias for push
router.replace('/users/2');
router.back();
router.forward();
router.go(-1);
```

In history mode, `push` calls `history.pushState` and then activates the route manually. In hash mode, changing `location.hash` triggers `hashchange`.

### Router pitfalls

- The router does not render a default layout or keep components alive.
- `_updateContent` clears the container before mounting a new component.
- Redirects are handled during route activation, not during route compilation.
- The wildcard route must be last.
- History mode requires server-side fallback routing.
- The click handler intercepts same-origin links but does not handle `download`, `mailto:`, or modifier keys. Those are teaching gaps.

## Store and router interaction

A common pattern:

1. Router selects a route.
2. Route handler dispatches a store action.
3. Store commits state.
4. Connected components update.

The todo example uses a function route to set a filter and re-render a component. This is enough for a demo but not a general data-loading solution.

## Next step

Read [Virtual DOM](05-virtual-dom.md) to see how rendered markup becomes DOM patches.
