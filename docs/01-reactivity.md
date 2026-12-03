# Reactivity

The reactivity layer is `js/reactive.js`. It provides `reactive`, `ref`, `computed`, `watch`, and `effectWrap`. The implementation is small enough to read in one sitting and complete enough to understand the main ideas behind Vue's reactivity system.

## The core idea

A reactive object is a `Proxy`. Reads record which effect is running. Writes notify the effects that read the changed key.

```js
const state = AtomicReactive.reactive({ count: 0 });

AtomicReactive.effectWrap(() => {
    console.log(state.count);
});

state.count++;
// Console prints 0, then 1.
```

The effect runs once immediately, tracks `count`, and runs again when `count` changes.

## Data structures

```js
const targetMap = new WeakMap();
const proxyCache = new WeakMap();
let activeEffect = null;
let shouldTrack = true;
```

`targetMap` maps a raw object to a `Map` of keys and dependency sets:

```text
targetMap: WeakMap
    raw object -> Map
        'count' -> Set of effects
        'items' -> Set of effects
        ITERATE_KEY -> Set of effects
```

`proxyCache` guarantees that the same raw object returns the same proxy. This matters for identity checks and for nested objects.

`activeEffect` is the effect currently collecting dependencies. `shouldTrack` allows temporary suppression.

## track

`track(target, key)` runs during a property read:

1. Return if there is no active effect or tracking is disabled.
2. Get or create the dependency map for the target.
3. Get or create the dependency set for the key.
4. Add the active effect to the set.
5. Add the set to the effect's own `deps` array.

The `deps` array is used by `effect.stop()` to remove the effect from every set it subscribed to.

## trigger

`trigger(target, key, type)` runs during a write:

1. Ignore a synthetic `length` notification for an array index that just grew the array.
2. Collect effects for the changed key.
3. For `add` and `delete`, also collect effects that iterate the object.
4. For an array index write, collect effects that read `length`.
5. Run each active effect through its scheduler, or call it directly.

The scheduler exists so components and watchers can batch work instead of rendering synchronously inside a setter.

## Proxy traps

### get

```js
get(raw, key, receiver) {
    if (key === '__isReactive') return true;
    if (Array.isArray(raw) && key === 'length') {
        track(raw, 'length');
    } else {
        track(raw, key);
    }
    const result = Reflect.get(raw, key, receiver);
    return canObserve(result) ? reactive(result) : result;
}
```

Nested objects are wrapped lazily. `state.user.name` tracks `user` on the root and `name` on the nested object.

Only plain objects and arrays are observed. `Date`, `Map`, `Set`, and class instances are returned as is.

### set

```js
set(raw, key, value, receiver) {
    const isArray = Array.isArray(raw);
    const hadKey = isArray
        ? isIndex(key) && Number(key) < raw.length
        : Object.prototype.hasOwnProperty.call(raw, key);
    const oldValue = raw[key];
    const oldLength = isArray ? raw.length : 0;
    const result = Reflect.set(raw, key, value, receiver);
    const changed = !Object.is(oldValue, value) || !hadKey;

    if (changed) {
        if (isArray && isIndex(key) && Number(key) >= oldLength && key !== 'length') {
            pendingLength.add(raw);
            queueMicrotask(() => pendingLength.delete(raw));
        }
        trigger(raw, key, hadKey ? 'set' : 'add');
    }
    return result;
}
```

The `pendingLength` set suppresses an extra render when pushing to an array. `push` writes the new index and then writes `length`. The index write already covers the update.

### deleteProperty

Deletes trigger only when the key existed and the delete succeeded.

### has and ownKeys

`in` checks and enumeration track dependencies. Enumeration uses `ITERATE_KEY` for objects and `length` for arrays.

## Effects

```js
const effect = AtomicReactive.effectWrap(() => {
    console.log(state.count);
}, {
    scheduler: () => scheduleRender()
});
```

`effectWrap`:

- returns early if the effect is stopped;
- saves and restores the previous active effect;
- clears the effect's dependency list before each run;
- calls the function;
- exposes `effect.active`, `effect.deps`, `effect.scheduler`, and `effect.stop()`.

`effect.stop()` marks the effect inactive and removes it from every dependency set. A stopped effect does nothing on later triggers.

## computed

`computed(getter)` creates a lazy derived value:

```js
const total = AtomicReactive.computed(() => state.price * state.count);
console.log(total.value);
```

Internals:

- the getter runs inside an effect with `lazy: true`;
- `value` and `dirty` live in the closure;
- when a dependency changes, the scheduler marks the value dirty and notifies consumers;
- reading `.value` recomputes only when dirty.

The component layer wraps each factory in `computed` and exposes it as a getter on `component.computed`.

## ref

```js
const count = AtomicReactive.ref(0);
count.value++;
```

`ref` is a small object with a `value` getter and setter. It tracks and triggers on the `'value'` key. It is useful for primitive values that cannot be proxied.

## watch

```js
const stop = AtomicReactive.watch(
    () => state.count,
    (value, oldValue) => {
        console.log(oldValue, value);
    },
    { immediate: true }
);

stop();
```

`watch` supports:

- a getter function, which tracks only what the getter reads;
- an object source, which is traversed deeply;
- a cleanup callback passed as the third argument;
- `immediate: true`;
- a returned stop function.

The watcher is an effect with `lazy: true`. Its scheduler queues the callback. Cleanup runs before the next callback and when the watcher stops.

## Integration with components

`AtomicLifecycle.initComponent` does three things:

1. Wraps component state with `reactive`.
2. Creates component computed refs.
3. Creates a deep watcher that schedules a render.

The watcher is deep because component templates can read any part of state. The scheduler coalesces updates with `queueMicrotask`.

## Limits and pitfalls

- Only plain objects and arrays are observed.
- Destructuring loses the proxy: `const { count } = state` reads once and does not stay reactive.
- Replacing a nested object with a non-plain value stops observation for that branch.
- Computed values are lazy and cached, but the cache is per component.
- `watch` with an object source traverses the whole object, which can be expensive.
- Array index deletion and length changes have special handling and deserve focused tests.
- A write inside an effect can trigger the same effect again. The scheduler in the component layer prevents a render loop only at the render boundary.

## Reading exercise

Open `tests/js/reactive.test.js` and find one test for each trap:

- `get`
- `set`
- `deleteProperty`
- `has`
- `ownKeys`

For each test, write down which dependency set receives the effect and which trigger path runs afterwards.

## Next step

Read [Templates and events](02-templates-and-events.md) to see how reactive state reaches markup.
