# Templates and events

Templates are strings. They are compiled to a JavaScript function and rendered to an HTML string, which then becomes a virtual DOM tree.

This design keeps the renderer small but introduces constraints that differ from React and Vue.

## Template scope

A template expression can read:

- direct state keys such as `count`;
- the `state` object;
- the `props` object;
- the `methods` object;
- the `computed` object;
- loop variables from `v-for`.

```html
<div>
    <p>{{ state.count }}</p>
    <p>{{ count }}</p>
    <p>{{ props.label }}</p>
    <p>{{ total }}</p>
</div>
```

The compiler builds a context from component props, state, computed values, and methods. Direct state keys and the `state` object point to the same reactive data.

## Text interpolation

```html
<p>{{ state.name }}</p>
```

The value is converted to a string and HTML-escaped:

```js
escapeHtml(value);
// & becomes &amp;
// < becomes &lt;
// > becomes &gt;
// " becomes &quot;
// ' becomes &#039;
```

`null` and `undefined` render as an empty string. A thrown expression logs an error and renders nothing for that expression.

Interpolation is text only. Do not put it inside a tag name or use it to build a tag structure.

## Attribute binding

```html
<a :href="state.url">Profile</a>
<input :disabled="state.busy">
<div :data-id="state.id"></div>
```

Bound attributes are escaped. Boolean attributes use presence semantics:

```html
<input :checked="state.accepted">
```

Supported boolean names are `checked`, `disabled`, `required`, `readonly`, `selected`, and `multiple`.

`key` is special. It is rendered as the `key` attribute so the virtual DOM can match children.

## Class binding

```html
<div :class="{ active: state.active, error: state.error }"></div>
```

This is a limited object syntax. It supports a comma-separated list of `name: condition` pairs. It does not support arrays, nested objects, or arbitrary expressions inside the class name.

For complex classes, compute a string in a method or computed value and bind a normal attribute.

## List rendering

```html
<ul>
    <li v-for="item in state.items" :key="item.id">{{ item.text }}</li>
</ul>
```

Supported forms:

```html
<li v-for="item in state.items"></li>
<li v-for="(item, index) in state.items"></li>
<li v-for="item in state.record"></li>
```

Arrays use the item and index. Objects use the value and key.

`v-for` is implemented by matching a tag pair with a regular expression. It works for normal element markup but is not a general HTML parser. Deeply nested structures with the same tag name can exceed the regex approach. Keep loops simple in teaching examples.

Keys are strongly recommended. Without keys, children are reconciled by position.

## Conditional rendering

```html
<p v-if="state.visible">Visible</p>
```

`v-if` compiles to an inline style:

```html
<p style="display:none" data-atomic-if>Visible</p>
```

The node stays in the DOM. State, event listeners, and form values inside it are preserved. This is deliberately different from React and Vue. It is simple, but it has accessibility and performance consequences.

There is no `v-else`, `v-else-if`, or `v-show`.

## Two-way binding

```html
<input v-model="state.name">
```

The compiler emits:

```html
<input
    value="${escapeHtml(state.name)}"
    data-atomic-event
    data-event-type="input"
    data-event-handler="__atomic_update"
    data-event-params='{"prop":"name"}'>
```

On input, the handler walks the property path and writes the value. A checkbox writes `checked`; other inputs write `value`.

`v-model` supports text fields and simple nested paths such as `state.user.name`. It does not support checkbox groups, radio groups, selects, or modifiers.

For checkbox and radio inputs, bind `:checked` and handle the change event manually.

## Events

```html
<button @click="increment">+</button>
<button @click="save(item)">Save</button>
<button @click.prevent="submit">Submit</button>
<button @click.stop="select">Select</button>
```

Handler contracts:

```js
// @click="increment"
increment(event) {}

// @click="save(item)"
save(item, event) {}
```

If a method returns `false`, the handler calls `event.preventDefault()`.

Supported modifiers are `prevent` and `stop`. Modifiers are collected from the attribute name:

```html
<button @click.prevent.stop="save">Save</button>
```

Unknown modifiers are stored but ignored.

## How compilation works

`preprocessDirectives` applies transformations in this order:

1. `v-for`
2. text interpolation
3. `v-if`
4. `:class`
5. bound attributes
6. `v-model`
7. event attributes

The result is wrapped in a JavaScript template literal and compiled:

```js
new Function(`${declarations}\nreturn \`${processed}\`;`);
```

This is fast and compact. It is also the reason the project requires `unsafe-eval` when a Content Security Policy is enabled.

## Why `new Function`

A full parser would be larger than the rest of the framework. The project chooses a small compiler with explicit limitations:

- no strict CSP;
- errors appear at runtime;
- template syntax is not statically checked;
- expressions have access to the surrounding context;
- generated code is difficult to debug in a source map.

For teaching, this is a useful contrast with compiled frameworks such as Svelte and runtime parsers such as Vue.

## Security rules for templates

- Never render untrusted template source. Templates are code.
- Interpolated values are escaped, but expressions are not sandboxed.
- Do not expose secrets in state that reaches the browser.
- Do not rely on `v-if` to hide sensitive markup. The node remains in the DOM.
- Treat `new Function` as an explicit security tradeoff, not a default.

## Debugging checklist

1. Check the browser console for template compile errors.
2. Confirm the template has one root element.
3. Confirm the event method name matches the component method.
4. Confirm the argument expression uses names available in scope.
5. Check whether the change is inside `v-if`. It may be hidden, not removed.
6. Check whether a list has stable keys.
7. Inspect the rendered HTML before blaming the diff.

## Next step

Read [Components and lifecycle](03-components-and-lifecycle.md) to see how templates, state, and hooks are owned by a component.
